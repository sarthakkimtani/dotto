// SEZNIK F2 Pro wire protocol, ported from the verified Mac driver (smolprint.py).
import { deflate } from "pako";

export const PRINTER_NAME_PREFIX = "F2";

export const SERVICE_UUID = "0000ff00-0000-1000-8000-00805f9b34fb";
export const DATA_UUID = "0000ff02-0000-1000-8000-00805f9b34fb";
export const REPLY_UUID = "0000ff01-0000-1000-8000-00805f9b34fb";
/** Notify: `01 nn` grants nn credits, `02 lo hi` sets the packet size. */
export const FLOW_UUID = "0000ff03-0000-1000-8000-00805f9b34fb";

export const HEAD_WIDTH = 576;
export const BYTES_PER_ROW = HEAD_WIDTH / 8;
export const DOTS_PER_MM = 12;
export const PRINT_SPEED_MM_PER_S = 5.8;
/** Clears the tear bar. */
export const DEFAULT_FEED_DOTS = 200;
/** From the print head up to the tear bar: anything less is still inside when the paper is torn. */
export const TEAR_BAR_DOTS = 180;
export const BODY_BLOCK_SIZE = 512;
export const DEFAULT_PACKET_SIZE = 100;

export type Density = 0 | 1 | 2;
export const DENSITIES: readonly { value: Density; label: string }[] = [
  { value: 0, label: "Normal" },
  { value: 1, label: "Better" },
  { value: 2, label: "Best" },
];

const START = [0x10, 0xff, 0xf1, 0x02];
const END = [0x10, 0xff, 0xf1, 0x45];

export const Command = {
  status: Uint8Array.of(0x10, 0xff, 0x40, 0x00, 0x00),
  deviceInfo: Uint8Array.of(0x10, 0xff, 0x70, 0x00, 0x00),
  /** Meaning unknown; SharpFox always sends it after connecting. */
  setup: Uint8Array.of(0x1a, 0x1f, 0x02, 0x01, 0x02, 0x00, 0x00, 0x00, 0x00),
  start: Uint8Array.from(START),
  density: (d: Density) => Uint8Array.of(0x10, 0xff, 0x10, 0x00, d),
  /** Any 16 bytes work; SharpFox sends random ones. */
  hello: (random16: Uint8Array) => {
    if (random16.length !== 16) throw new Error("hello needs 16 bytes");
    const msg = new Uint8Array(19);
    msg.set([0x1f, 0xc0, 0x51]);
    msg.set(random16, 3);
    return msg;
  },
} as const;

/** Its own inverse. */
export const LUT = hexToBytes(
  "c24add8097f70f885b5737ec4b866d063afa1829bf281e7312db60b2516416da" +
    "7dfdad3d62fb6f70151390f6a3cba29eee4c6159c869a50a8f9610c4d623f28c" +
    "bdb650e3e57e76ca79b5010c31d198d2421caae4675ce109c5337c0855c9e8ac" +
    "1a3224681dd9d8546335a874ab0ecf2627ccbb176b87468bc648b4ea5a2045e7" +
    "03b3a9c3ce8d0d7507fc9d773f8591382a8ee0c0feed39044eebf3a7a68a2fb0" +
    "f1ae2e2cd4369c9b6a82526c5f22a1e99fef1b817a4941b9ffb7c172f540d714" +
    "93ba00833b5878d0345d472d71f4846ec74d4fe6a4f93cbe66651f19f802dfde" +
    "9256f0435344d37f5eaf7b990b9530b1e2a03e9acdbc2b05dcd51125892194b8",
);

/** The printer needs zlib with a 1 KB window (windowBits 10). */
export function encodeImage(bits: Uint8Array): Uint8Array {
  const mapped = new Uint8Array(bits.length);
  for (let i = 0; i < bits.length; i++) mapped[i] = LUT[bits[i]];
  return deflate(mapped, { level: 9, windowBits: 10 });
}

/**
 * Each command must be its own write: if density shares a packet with the next bytes, the printer
 * ignores it and solid areas print grey.
 */
export function buildJob(
  bits: Uint8Array,
  rows: number,
  density: Density,
  feedDots: number = DEFAULT_FEED_DOTS,
): Uint8Array[] {
  if (bits.length !== rows * BYTES_PER_ROW) {
    throw new Error(`Expected ${rows * BYTES_PER_ROW} image bytes, got ${bits.length}`);
  }
  if (rows < 1 || rows > 0xffff) throw new Error(`Unsupported image height: ${rows} rows`);

  const z = encodeImage(bits);
  const feed: number[] = [];
  for (let k = 0; k < feedDots; k += 255) feed.push(0x1b, 0x4a, Math.min(255, feedDots - k));

  const head = [0x1f, 0x10, ...be(BYTES_PER_ROW, 2), ...be(rows, 2), ...be(z.length, 4)];
  const before = [...START, 0x1f, 0x80, 0x01, 0x10, 0x1f, 0x11, 0x51, ...head];
  const after = [...feed, 0x1f, 0x11, 0x50, ...END];

  const body = new Uint8Array(1024 + before.length + z.length + after.length);
  let o = 1024; // SharpFox leads with 1024 zero bytes
  body.set(before, o);
  o += before.length;
  body.set(z, o);
  o += z.length;
  body.set(after, o);

  const messages = [Command.status, Command.density(density), Command.start];
  for (let i = 0; i < body.length; i += BODY_BLOCK_SIZE) {
    messages.push(body.subarray(i, Math.min(body.length, i + BODY_BLOCK_SIZE)));
  }
  return messages;
}

export function toPackets(message: Uint8Array, size: number): Uint8Array[] {
  const packets: Uint8Array[] = [];
  for (let i = 0; i < message.length; i += size) {
    packets.push(message.subarray(i, Math.min(message.length, i + size)));
  }
  return packets;
}

export type FlowEvent = { credits: number } | { packetSize: number };

export function parseFlow(data: ArrayLike<number>): FlowEvent[] {
  const events: FlowEvent[] = [];
  let i = 0;
  while (i < data.length) {
    if (data[i] === 0x01 && i + 1 < data.length) {
      events.push({ credits: data[i + 1] });
      i += 2;
    } else if (data[i] === 0x02 && i + 2 < data.length) {
      events.push({ packetSize: data[i + 1] | (data[i + 2] << 8) });
      i += 3;
    } else {
      break;
    }
  }
  return events;
}

export interface DeviceInfo {
  name: string;
  mac?: string;
  firmware?: string;
  serial?: string;
  /** Probably battery %, unconfirmed. */
  battery?: number;
}

/** e.g. `F2_Pro_0B8B|55:55:…|5E:55:…|2.0.2|C23AG25521231|36` */
export function parseDeviceInfo(text: string): DeviceInfo | null {
  const parts = text.split("|").map((p) => p.trim());
  if (parts.length < 4 || !parts[0].startsWith(PRINTER_NAME_PREFIX)) return null;
  const battery = Number(parts[5]);
  return {
    name: parts[0],
    mac: parts[1] || undefined,
    firmware: parts[3] || undefined,
    serial: parts[4] || undefined,
    battery: Number.isFinite(battery) && battery >= 0 && battery <= 100 ? battery : undefined,
  };
}

/** Windows hands over the whole advertised name field, padding bytes and all. */
export function cleanPrinterName(raw: string): string {
  return raw.replace(/[^\x20-\x7e][\s\S]*$/, "").trim();
}

export function bytesToAscii(data: ArrayLike<number>): string {
  let s = "";
  for (let i = 0; i < data.length; i++) s += String.fromCharCode(data[i]);
  return s;
}

/** "OK" acknowledges the start command, mid-send. It does not mean printed. */
export function isJobAccepted(data: ArrayLike<number>): boolean {
  return bytesToAscii(data).replace(/[\0\s]+/g, "") === "OK";
}

/** A single `AA` byte: the job has printed. */
export function isJobPrinted(data: ArrayLike<number>): boolean {
  return data.length === 1 && data[0] === 0xaa;
}

export type PrinterStatus = "ready" | "busy";

export function parseStatus(data: ArrayLike<number>): PrinterStatus | null {
  if (data.length !== 1) return null;
  if (data[0] === 0x00) return "ready";
  if (data[0] === 0x01) return "busy";
  return null;
}

function be(value: number, bytes: number): number[] {
  const out: number[] = [];
  for (let i = bytes - 1; i >= 0; i--) out.push(Math.floor(value / 2 ** (8 * i)) & 0xff);
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}
