import { BrowserWindow, ipcMain, shell } from "electron";

import type { PrinterFailure, PrinterResult, PrintRequest } from "@shared/printer";
import { PrinterChannel } from "@shared/printer";
import { BYTES_PER_ROW, type Density } from "@shared/protocol";

import { PrinterError } from "./errors";
import { printerLogPath } from "./log";
import type { PrinterService } from "./printer-service";

const MAX_FEED_DOTS = 2_000;
const DENSITY_VALUES: readonly Density[] = [0, 1, 2];

export function registerPrinterIpc(service: PrinterService): void {
  service.on("change", (snapshot) => {
    for (const window of BrowserWindow.getAllWindows()) {
      window.webContents.send(PrinterChannel.change, snapshot);
    }
  });

  ipcMain.handle(PrinterChannel.snapshot, () => service.snapshot());
  ipcMain.handle(PrinterChannel.startScan, () => settle(() => service.startScan()));
  ipcMain.handle(PrinterChannel.stopScan, () => settle(() => service.stopScan()));
  ipcMain.handle(PrinterChannel.disconnect, () => settle(() => service.disconnect()));
  ipcMain.handle(PrinterChannel.connect, (_event, id: string) =>
    settle(() => {
      if (typeof id !== "string") throw invalid("Missing printer id.");
      return service.connect(id);
    }),
  );
  ipcMain.handle(PrinterChannel.print, (_event, request: PrintRequest) =>
    settle(() => {
      validatePrintRequest(request);
      return service.print(request);
    }),
  );
  ipcMain.handle(PrinterChannel.showLog, () => shell.showItemInFolder(printerLogPath()));
}

function validatePrintRequest(request: PrintRequest): void {
  if (typeof request !== "object" || request === null) throw invalid("Missing print request.");
  const { bits, rows, density, feedDots } = request;
  if (!Number.isInteger(rows) || rows < 1 || rows > 0xffff) throw invalid("Invalid image height.");
  if (!(bits instanceof Uint8Array) || bits.length !== rows * BYTES_PER_ROW) {
    throw invalid("Invalid image data.");
  }
  if (!DENSITY_VALUES.includes(density)) throw invalid("Invalid density.");
  if (
    feedDots !== undefined &&
    !(Number.isInteger(feedDots) && feedDots >= 0 && feedDots <= MAX_FEED_DOTS)
  ) {
    throw invalid("Invalid feed length.");
  }
}

async function settle<T>(run: () => Promise<T>): Promise<PrinterResult<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return {
      ok: false,
      error: toFailure(error instanceof Error ? error : new Error(String(error))),
    };
  }
}

function toFailure(error: Error): PrinterFailure {
  if (error instanceof PrinterError) return { code: error.code, message: error.message };
  console.error("[printer] unexpected error:", error);
  return { code: "unexpected", message: "Something went wrong. Try again." };
}

function invalid(message: string): PrinterError {
  return new PrinterError("invalid-request", message);
}
