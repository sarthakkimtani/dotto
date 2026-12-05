import type { Density, DeviceInfo } from "./protocol";

export type AdapterState =
  | "unknown"
  | "resetting"
  | "poweredOn"
  | "poweredOff"
  | "unauthorized"
  | "unsupported";

export type ConnectionState = "disconnected" | "connecting" | "connected" | "reconnecting";

export interface DiscoveredPrinter {
  id: string;
  name: string;
  rssi: number;
}

export interface ConnectedPrinter {
  id: string;
  name: string;
  info?: DeviceInfo;
}

export interface PrintProgress {
  phase: "sending" | "printing";
  sentBytes: number;
  totalBytes: number;
}

export interface PrinterSnapshot {
  adapter: AdapterState;
  scanning: boolean;
  discovered: DiscoveredPrinter[];
  connection: ConnectionState;
  printer: ConnectedPrinter | null;
  job: PrintProgress | null;
}

export interface PrintRequest {
  /** rows × 72 bytes, MSB first, 1 = black. */
  bits: Uint8Array;
  rows: number;
  density: Density;
  feedDots?: number;
}

export interface PrintResult {
  /** False if the printer never reported it printed (it may still have). */
  confirmed: boolean;
}

export type PrinterErrorCode =
  | "bluetooth-off"
  | "bluetooth-unauthorized"
  | "bluetooth-unavailable"
  | "not-found"
  | "unsupported-printer"
  | "connect-failed"
  | "not-connected"
  | "busy"
  | "disconnected"
  | "timeout"
  | "print-failed"
  | "invalid-request"
  | "unexpected";

export interface PrinterFailure {
  code: PrinterErrorCode;
  message: string;
}

/** IPC drops custom error fields, so calls return their failure instead of throwing. */
export type PrinterResult<T> = { ok: true; value: T } | { ok: false; error: PrinterFailure };

export const PrinterChannel = {
  snapshot: "printer:snapshot",
  startScan: "printer:start-scan",
  stopScan: "printer:stop-scan",
  connect: "printer:connect",
  disconnect: "printer:disconnect",
  print: "printer:print",
  change: "printer:change",
  showLog: "printer:show-log",
} as const;
