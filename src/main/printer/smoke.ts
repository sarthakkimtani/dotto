// Dev-only hardware check (`pnpm printer:smoke`): two jobs over one connection.

import type { DiscoveredPrinter, PrintRequest } from "@shared/printer";
import { BYTES_PER_ROW, HEAD_WIDTH } from "@shared/protocol";
import { loadNoble } from "./ble";
import { PrinterService } from "./printer-service";

const FIND_TIMEOUT_MS = 15_000;

const log = (message: string): void => console.log(`[printer:smoke] ${message}`);

export async function runPrinterSmokeTest(): Promise<void> {
  const service = new PrinterService();
  let last = "";
  service.on("change", (s) => {
    const line = `bluetooth=${s.adapter} scanning=${s.scanning} connection=${s.connection}`;
    if (line !== last) log(line);
    last = line;
  });

  const seen = new Map<string, string>();
  const noble = await loadNoble();
  noble.on("discover", (p) =>
    seen.set(p.id, `${p.advertisement?.localName ?? "(no name)"} ${p.rssi}`),
  );

  try {
    log("scanning… (switch the printer on, and quit SharpFox: the printer takes one connection)");
    await service.startScan();
    const printer = await waitForPrinter(service).catch((error) => {
      log(`nearby devices (${seen.size}): ${[...seen.values()].sort().join(", ") || "none"}`);
      throw error;
    });
    log(`found ${printer.name} (${printer.id}, RSSI ${printer.rssi})`);

    let started = Date.now();
    await service.connect(printer.id);
    log(`connected in ${Date.now() - started} ms`);
    await new Promise((r) => setTimeout(r, 500));
    log(`device info: ${JSON.stringify(service.snapshot().printer?.info ?? null)}`);

    started = Date.now();
    const first = await service.print({ ...testPattern(), density: 2 });
    log(
      `test pattern: ${first.confirmed ? "printed" : "NOT confirmed"} in ${Date.now() - started} ms`,
    );

    started = Date.now();
    const second = await service.print({ ...bar(24), density: 2, feedDots: 120 });
    log(
      `second job: ${second.confirmed ? "printed" : "NOT confirmed"} in ${Date.now() - started} ms`,
    );
  } finally {
    await service.dispose();
    log("disconnected");
  }
}

function waitForPrinter(service: PrinterService): Promise<DiscoveredPrinter> {
  return new Promise((resolve, reject) => {
    const check = () => {
      const found = service.snapshot().discovered[0];
      if (!found) return;
      cleanup();
      resolve(found);
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error("No printer found within 15 s."));
    }, FIND_TIMEOUT_MS);
    const cleanup = () => {
      clearTimeout(timer);
      service.off("change", check);
    };
    service.on("change", check);
    check();
  });
}

// A grey or mottled solid block means the density command wasn't applied.
function testPattern(): Omit<PrintRequest, "density"> {
  const rows = 288;
  const bits = new Uint8Array(rows * BYTES_PER_ROW);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < HEAD_WIDTH; x++) {
      const border = x < 6 || x >= HEAD_WIDTH - 6 || y < 6 || y >= rows - 6;
      const inner = x >= 24 && x < HEAD_WIDTH - 24;
      const solid = inner && y >= 24 && y < 96;
      const stripes = inner && y >= 120 && y < 192 && ((x >> 2) & 1) === 0;
      const checker = inner && y >= 216 && y < 264 && ((x >> 3) + (y >> 3)) % 2 === 0;
      if (border || solid || stripes || checker)
        bits[y * BYTES_PER_ROW + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return { bits, rows };
}

function bar(rows: number): Omit<PrintRequest, "density"> {
  return { bits: new Uint8Array(rows * BYTES_PER_ROW).fill(0xff), rows };
}
