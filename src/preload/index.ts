import { contextBridge, type IpcRendererEvent, ipcRenderer } from "electron";

import { HistoryChannel, type HistoryEntry, type NewHistoryEntry } from "@shared/history";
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
  showLog: (): Promise<void> => ipcRenderer.invoke(PrinterChannel.showLog),
  onChange(listener: (snapshot: PrinterSnapshot) => void): () => void {
    function handler(_event: IpcRendererEvent, snapshot: PrinterSnapshot): void {
      listener(snapshot);
    }
    ipcRenderer.on(PrinterChannel.change, handler);
    return () => ipcRenderer.removeListener(PrinterChannel.change, handler);
  },
};

const history = {
  list: (): Promise<HistoryEntry[]> => ipcRenderer.invoke(HistoryChannel.list),
  bits: (id: string): Promise<Uint8Array | null> => ipcRenderer.invoke(HistoryChannel.bits, id),
  add: (entry: NewHistoryEntry): Promise<HistoryEntry> =>
    ipcRenderer.invoke(HistoryChannel.add, entry),
  remove: (id: string): Promise<void> => ipcRenderer.invoke(HistoryChannel.remove, id),
  clear: (): Promise<void> => ipcRenderer.invoke(HistoryChannel.clear),
};

const api = {
  platform: process.platform,
  printer,
  history,
};

export type DottoApi = typeof api;

contextBridge.exposeInMainWorld("dotto", api);
