import { contextBridge, type IpcRendererEvent, ipcRenderer } from "electron";

import {
  PrinterChannel,
  type PrinterResult,
  type PrinterSnapshot,
  type PrintRequest,
  type PrintResult,
} from "@shared/printer";

const printer = {
  getSnapshot: (): Promise<PrinterSnapshot> => ipcRenderer.invoke(PrinterChannel.snapshot),
  startScan: (): Promise<PrinterResult<void>> => ipcRenderer.invoke(PrinterChannel.startScan),
  stopScan: (): Promise<PrinterResult<void>> => ipcRenderer.invoke(PrinterChannel.stopScan),
  connect: (id: string): Promise<PrinterResult<void>> =>
    ipcRenderer.invoke(PrinterChannel.connect, id),
  disconnect: (): Promise<PrinterResult<void>> => ipcRenderer.invoke(PrinterChannel.disconnect),
  print: (request: PrintRequest): Promise<PrinterResult<PrintResult>> =>
    ipcRenderer.invoke(PrinterChannel.print, request),
  onChange(listener: (snapshot: PrinterSnapshot) => void): () => void {
    function handler(_event: IpcRendererEvent, snapshot: PrinterSnapshot): void {
      listener(snapshot);
    }
    ipcRenderer.on(PrinterChannel.change, handler);
    return () => ipcRenderer.removeListener(PrinterChannel.change, handler);
  },
};

const api = {
  platform: process.platform,
  printer,
};

export type DottoApi = typeof api;

contextBridge.exposeInMainWorld("dotto", api);
