import { randomBytes } from "node:crypto";
import { EventEmitter } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import type { Characteristic, Noble, Peripheral } from "@stoprocent/noble";

import type {
  AdapterState,
  ConnectedPrinter,
  ConnectionState,
  DiscoveredPrinter,
  PrinterSnapshot,
  PrintProgress,
  PrintRequest,
  PrintResult,
} from "@shared/printer";
import {
  buildJob,
  bytesToAscii,
  Command,
  cleanPrinterName,
  DATA_UUID,
  DEFAULT_FEED_DOTS,
  type DeviceInfo,
  FLOW_UUID,
  isJobAccepted,
  isJobPrinted,
  PRINTER_NAME_PREFIX,
  parseDeviceInfo,
  REPLY_UUID,
  SERVICE_UUID,
  toPackets,
} from "@shared/protocol";

import { loadNoble, shortUuid } from "./ble";
import { PrinterError, toPrinterError } from "./errors";
import { CreditGate } from "./flow-control";
import { log } from "./log";

const ADAPTER_READY_TIMEOUT_MS = 5_000;
const SCAN_DURATION_MS = 20_000;
const CONNECT_TIMEOUT_MS = 15_000;
const FIRST_GRANT_TIMEOUT_MS = 5_000;
const CREDIT_TIMEOUT_MS = 10_000;
// The printer runs at ~6 mm/s (~14 ms per row); allow about double.
const DONE_TIMEOUT_MS = 15_000;
const DONE_TIMEOUT_PER_ROW_MS = 30;
const RECONNECT_DELAYS_MS = [1_000, 3_000, 8_000];
// About the pace macOS reaches. Windows grants credits twice as fast, and long jobs stalled there.
const PACKET_INTERVAL_MS = 8;

interface Link {
  peripheral: Peripheral;
  data: Characteristic;
  reply: Characteristic;
  flow: Characteristic;
  gate: CreditGate;
  lastWriteAt: number;
  info?: DeviceInfo;
  /** Set if the printer drops before the link is published. */
  dropped?: boolean;
  settleJob?: (confirmed: boolean) => void;
  /** `AA` only counts after this job's "OK". */
  jobAccepted?: boolean;
  /** Kept so teardown removes only ours; noble adds listeners of its own. */
  onFlow: (data: Buffer) => void;
  onReply: (data: Buffer) => void;
  onDisconnect: () => void;
}

interface Discovered {
  printer: DiscoveredPrinter;
  peripheral: Peripheral;
}

export class PrinterService extends EventEmitter<{ change: [PrinterSnapshot] }> {
  #noble: Noble | null = null;
  #adapter: AdapterState = "unknown";
  #scanning = false;
  #scanTimer: NodeJS.Timeout | null = null;
  #discovered = new Map<string, Discovered>();
  #connection: ConnectionState = "disconnected";
  #printer: ConnectedPrinter | null = null;
  #job: PrintProgress | null = null;
  #link: Link | null = null;
  /** Bumped by connect() and disconnect(); an open that outlives its session is discarded. */
  #session = 0;
  #reconnectTimer: NodeJS.Timeout | null = null;
  #connectPending = false;
  /** An open in progress, so disconnect() can abort it before another starts on the same peripheral. */
  #opening: { peripheral: Peripheral; settled: Promise<void> } | null = null;

  readonly #onStateChange = (state: AdapterState): void => {
    this.#adapter = state;
    if (state !== "poweredOn") this.#scanning = false;
    this.#emit();
  };

  readonly #onScanStop = (): void => {
    if (!this.#scanning) return;
    this.#scanning = false;
    this.#emit();
  };

  readonly #onDiscover = (peripheral: Peripheral): void => {
    const name = cleanPrinterName(peripheral.advertisement?.localName ?? "");
    if (!name.startsWith(PRINTER_NAME_PREFIX)) return;
    const existing = this.#discovered.get(peripheral.id);
    const printer = { id: peripheral.id, name, rssi: peripheral.rssi };
    this.#discovered.set(peripheral.id, { printer, peripheral });
    if (!existing || existing.printer.name !== name) this.#emit();
  };

  snapshot(): PrinterSnapshot {
    return {
      adapter: this.#adapter,
      scanning: this.#scanning,
      discovered: [...this.#discovered.values()].map((d) => d.printer),
      connection: this.#connection,
      printer: this.#printer,
      job: this.#job,
    };
  }

  async startScan(): Promise<void> {
    if (this.#scanning) return;
    this.#scanning = true;
    try {
      const noble = await this.#poweredOn();
      this.#discovered.clear();
      // Duplicates on: the name can arrive in a later advertisement.
      await noble.startScanningAsync([], true);
    } catch (error) {
      this.#scanning = false;
      this.#emit();
      throw error;
    }
    this.#scanTimer = setTimeout(() => void this.stopScan(), SCAN_DURATION_MS);
    this.#emit();
  }

  async stopScan(): Promise<void> {
    if (this.#scanTimer) clearTimeout(this.#scanTimer);
    this.#scanTimer = null;
    if (!this.#noble || !this.#scanning) return;
    this.#scanning = false;
    this.#emit();
    await this.#noble.stopScanningAsync();
  }

  async connect(id: string): Promise<void> {
    if (this.#connection === "connected" && this.#printer?.id === id) return;
    if (this.#connectPending) throw new PrinterError("busy", "Already connecting to a printer.");
    const entry = this.#discovered.get(id);
    if (!entry) {
      throw new PrinterError("not-found", "That printer is no longer nearby. Scan again.");
    }

    this.#connectPending = true;
    try {
      await this.stopScan();
      await this.disconnect();
      const session = ++this.#session;
      this.#connection = "connecting";
      this.#printer = { id, name: entry.printer.name };
      this.#emit();

      let outcome: "published" | "stale" | "dropped";
      try {
        outcome = await this.#publish(await this.#trackOpen(entry.peripheral), session);
      } catch (error) {
        this.#failConnect(session);
        throw error instanceof Error ? toPrinterError(error, "connect-failed") : error;
      }
      if (outcome === "published") return;
      this.#failConnect(session);
      throw new PrinterError(
        "disconnected",
        outcome === "stale"
          ? "Connecting was cancelled."
          : "The printer disconnected while connecting.",
      );
    } finally {
      this.#connectPending = false;
    }
  }

  async autoConnect(id: string): Promise<void> {
    try {
      await this.startScan();
    } catch {
      return;
    }
    const found = await new Promise<boolean>((resolve) => {
      const check = () => {
        if (this.#discovered.has(id) || !this.#scanning) {
          this.off("change", check);
          resolve(this.#discovered.has(id));
        }
      };
      this.on("change", check);
      check();
    });
    if (found && this.#connection === "disconnected" && !this.#connectPending) {
      await this.connect(id).catch(() => {});
    }
  }

  async disconnect(): Promise<void> {
    this.#session++;
    this.#cancelReconnect();
    const link = this.#link;
    this.#link = null;
    this.#connection = "disconnected";
    this.#printer = null;
    this.#emit();
    if (link) {
      this.#teardown(link);
      await link.peripheral.disconnectAsync().catch(() => {});
    }
    const opening = this.#opening;
    if (opening) {
      await opening.peripheral.disconnectAsync().catch(() => {});
      await opening.settled;
    }
  }

  async print(request: PrintRequest): Promise<PrintResult> {
    const link = this.#link;
    if (!link || this.#connection !== "connected") {
      throw new PrinterError("not-connected", "Connect to a printer first.");
    }
    if (this.#job) throw new PrinterError("busy", "The printer is still busy with another print.");

    const messages = buildJob(request.bits, request.rows, request.density, request.feedDots);
    const totalBytes = messages.reduce((sum, m) => sum + m.length, 0);
    log(`job: ${request.rows} rows, ${totalBytes} bytes, density ${request.density}`);
    this.#job = { phase: "sending", sentBytes: 0, totalBytes };
    this.#emit();

    // Listen before sending so a fast reply isn't missed.
    link.jobAccepted = false;
    const done = new Promise<boolean>((resolve) => {
      link.settleJob = resolve;
    });
    let doneTimer: NodeJS.Timeout | undefined;
    try {
      let sentBytes = 0;
      for (const message of messages) {
        await this.#write(link, message);
        sentBytes += message.length;
        this.#job = { phase: "sending", sentBytes, totalBytes };
        this.#emit();
      }
      this.#job = { phase: "printing", sentBytes, totalBytes };
      log(`job: all ${sentBytes} bytes sent`);
      this.#emit();

      const rows = request.rows + (request.feedDots ?? DEFAULT_FEED_DOTS);
      const timeout = DONE_TIMEOUT_MS + rows * DONE_TIMEOUT_PER_ROW_MS;
      doneTimer = setTimeout(() => link.settleJob?.(false), timeout);
      const confirmed = await done;
      log(confirmed ? "job printed" : "job not confirmed");
      return { confirmed };
    } catch (error) {
      log(`job failed after ${this.#job?.sentBytes} of ${totalBytes} bytes, ${request.rows} rows`);
      log(`job failed: ${error instanceof Error ? error.message : String(error)}`);
      throw error instanceof Error ? toPrinterError(error, "print-failed") : error;
    } finally {
      clearTimeout(doneTimer);
      link.settleJob = undefined;
      link.jobAccepted = undefined;
      this.#job = null;
      this.#emit();
    }
  }

  /** Disconnects if the printer answers in time, then always stops noble. */
  async dispose(timeoutMs = 1500): Promise<void> {
    const graceful = (async () => {
      await this.stopScan().catch(() => {});
      await this.disconnect().catch(() => {});
    })();
    await Promise.race([graceful, sleep(timeoutMs)]);
    this.#noble?.off("stateChange", this.#onStateChange);
    this.#noble?.off("scanStop", this.#onScanStop);
    this.#noble?.off("discover", this.#onDiscover);
    // Releases the native callback; otherwise Node's teardown deadlocks on it and quit hangs.
    this.#noble?.stop();
    this.removeAllListeners();
  }

  async #ensureNoble(): Promise<Noble> {
    if (this.#noble) return this.#noble;
    const noble = await loadNoble();
    noble.on("stateChange", this.#onStateChange);
    noble.on("scanStop", this.#onScanStop);
    noble.on("discover", this.#onDiscover);
    this.#adapter = noble.state;
    this.#noble = noble;
    return noble;
  }

  async #poweredOn(): Promise<Noble> {
    const noble = await this.#ensureNoble();
    if (noble.state === "unknown" || noble.state === "resetting") {
      await new Promise<void>((resolve) => {
        function done(): void {
          clearTimeout(timer);
          noble.removeListener("stateChange", onChange);
          resolve();
        }
        function onChange(state: AdapterState): void {
          if (state !== "unknown" && state !== "resetting") done();
        }
        const timer = setTimeout(done, ADAPTER_READY_TIMEOUT_MS);
        noble.on("stateChange", onChange);
      });
    }
    switch (noble.state) {
      case "poweredOn":
        return noble;
      case "poweredOff":
        throw new PrinterError("bluetooth-off", "Bluetooth is turned off.");
      case "unauthorized":
        throw new PrinterError(
          "bluetooth-unauthorized",
          process.platform === "darwin"
            ? "Dotto isn't allowed to use Bluetooth. Turn it on in System Settings → Privacy & Security → Bluetooth."
            : "Dotto isn't allowed to use Bluetooth. Check your Bluetooth privacy settings.",
        );
      default:
        throw new PrinterError(
          "bluetooth-unavailable",
          "Bluetooth isn't available on this computer.",
        );
    }
  }

  /** Not published; a drop before then fails the open. */
  async #open(peripheral: Peripheral): Promise<Link> {
    await withTimeout(peripheral.connectAsync(), CONNECT_TIMEOUT_MS, () => {
      // Otherwise CoreBluetooth keeps trying forever.
      void peripheral.disconnectAsync().catch(() => {});
      return new PrinterError("connect-failed", "Couldn't reach the printer. Is it on and nearby?");
    });

    let link: Link | null = null;
    try {
      const { characteristics } = await peripheral.discoverSomeServicesAndCharacteristicsAsync(
        [shortUuid(SERVICE_UUID)],
        [DATA_UUID, REPLY_UUID, FLOW_UUID].map(shortUuid),
      );
      function find(uuid: string): Characteristic {
        const match = characteristics.find((c) => shortUuid(c.uuid) === shortUuid(uuid));
        if (!match) {
          throw new PrinterError("unsupported-printer", "This printer isn't supported by Dotto.");
        }
        return match;
      }
      const gate = new CreditGate();
      const current: Link = {
        peripheral,
        data: find(DATA_UUID),
        reply: find(REPLY_UUID),
        flow: find(FLOW_UUID),
        gate,
        lastWriteAt: 0,
        onFlow: (data) => {
          gate.handle(data);
          log(`flow ${data.toString("hex")}, ${gate.credits} credits`);
        },
        onReply: (data) => this.#onReply(current, data),
        onDisconnect: () => this.#onDisconnect(current),
      };
      link = current;
      current.flow.on("data", current.onFlow);
      current.reply.on("data", current.onReply);
      peripheral.once("disconnect", current.onDisconnect);

      await current.flow.subscribeAsync();
      await current.reply.subscribeAsync();
      await current.gate.whenGranted(FIRST_GRANT_TIMEOUT_MS);
      await sleep(100); // let the packet-size notification arrive too
      log(`packet size ${current.gate.packetSize}, mtu ${peripheral.mtu}`);

      for (const message of [Command.hello(randomBytes(16)), Command.deviceInfo, Command.status]) {
        await this.#write(current, message);
        await sleep(50);
      }
      await sleep(500);
      await this.#write(current, Command.setup);
      await sleep(300);
      if (current.dropped) throw new PrinterError("disconnected", "The printer disconnected.");
      return current;
    } catch (error) {
      if (link) this.#teardown(link);
      await peripheral.disconnectAsync().catch(() => {});
      throw error;
    }
  }

  async #trackOpen(peripheral: Peripheral): Promise<Link> {
    const open = this.#open(peripheral);
    const entry = {
      peripheral,
      settled: open.then(
        () => {},
        () => {},
      ),
    };
    this.#opening = entry;
    try {
      return await open;
    } finally {
      if (this.#opening === entry) this.#opening = null;
    }
  }

  async #publish(link: Link, session: number): Promise<"published" | "stale" | "dropped"> {
    if (session !== this.#session || link.dropped) {
      this.#teardown(link);
      await link.peripheral.disconnectAsync().catch(() => {});
      return session !== this.#session ? "stale" : "dropped";
    }
    this.#link = link;
    this.#connection = "connected";
    if (this.#printer) this.#printer = { ...this.#printer, info: link.info };
    this.#emit();
    return "published";
  }

  #failConnect(session: number): void {
    if (session !== this.#session) return;
    this.#connection = "disconnected";
    this.#printer = null;
    this.#emit();
  }

  async #write(link: Link, message: Uint8Array): Promise<void> {
    for (const packet of toPackets(message, link.gate.packetSize)) {
      await link.gate.acquire(CREDIT_TIMEOUT_MS);
      const wait = link.lastWriteAt + PACKET_INTERVAL_MS - Date.now();
      if (wait > 0) await sleep(wait);
      const started = Date.now();
      link.lastWriteAt = started;
      await link.data.writeAsync(Buffer.from(packet), true);
      log(
        `wrote ${packet.length} bytes in ${Date.now() - started}ms, ${link.gate.credits} credits`,
      );
    }
  }

  #onReply(link: Link, data: Buffer): void {
    // Longer replies can hold the serial number.
    log(data.length > 4 ? `reply, ${data.length} bytes` : `reply ${data.toString("hex")}`);
    if (isJobAccepted(data)) {
      if (link.settleJob) link.jobAccepted = true;
      return;
    }
    if (isJobPrinted(data)) {
      if (link.jobAccepted) link.settleJob?.(true);
      return;
    }
    const info = parseDeviceInfo(bytesToAscii(data));
    if (!info) return;
    link.info = info;
    if (this.#link === link && this.#printer) {
      this.#printer = { ...this.#printer, info };
      this.#emit();
    }
  }

  #onDisconnect(link: Link): void {
    log("disconnected");
    if (this.#link !== link) {
      // Not published yet: fail the open instead of reconnecting.
      link.dropped = true;
      link.gate.fail(new PrinterError("disconnected", "The printer disconnected."));
      return;
    }
    this.#link = null;
    this.#teardown(link);
    this.#connection = "reconnecting";
    this.#emit();
    this.#reconnect(link.peripheral, this.#session, 0);
  }

  #reconnect(peripheral: Peripheral, session: number, attempt: number): void {
    const delay = RECONNECT_DELAYS_MS[attempt];
    if (delay === undefined) {
      this.#connection = "disconnected";
      this.#printer = null;
      this.#emit();
      return;
    }
    this.#reconnectTimer = setTimeout(async () => {
      this.#reconnectTimer = null;
      if (session !== this.#session) return;
      const outcome = await this.#trackOpen(peripheral)
        .then((link) => this.#publish(link, session))
        .catch(() => "dropped" as const);
      if (outcome === "dropped" && session === this.#session) {
        this.#reconnect(peripheral, session, attempt + 1);
      }
    }, delay);
  }

  #cancelReconnect(): void {
    if (this.#reconnectTimer) clearTimeout(this.#reconnectTimer);
    this.#reconnectTimer = null;
  }

  #teardown(link: Link): void {
    link.gate.fail(new PrinterError("disconnected", "The printer disconnected."));
    link.settleJob?.(false);
    link.flow.removeListener("data", link.onFlow);
    link.reply.removeListener("data", link.onReply);
    link.peripheral.removeListener("disconnect", link.onDisconnect);
  }

  #emit(): void {
    this.emit("change", this.snapshot());
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, onTimeout: () => Error): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(onTimeout()), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
