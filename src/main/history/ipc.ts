import { ipcMain } from "electron";

import { HistoryChannel, type HistoryText, type NewHistoryEntry } from "@shared/history";
import { BYTES_PER_ROW } from "@shared/protocol";
import { FONT_IDS, TEXT_ALIGNS, TEXT_SIZE_PT, type TextSettings } from "@shared/text";

import type { HistoryStore } from "./history-store";

const MAX_TITLE = 200;
const MAX_TEXT = 20_000;

export function registerHistoryIpc(store: HistoryStore): void {
  ipcMain.handle(HistoryChannel.list, () => store.list());
  ipcMain.handle(HistoryChannel.bits, (_event, id: string) => {
    if (typeof id !== "string") throw new Error("Missing history id.");
    return store.bits(id);
  });
  ipcMain.handle(HistoryChannel.add, (_event, entry: NewHistoryEntry) => {
    validateEntry(entry);
    return store.add({ ...entry, title: entry.title.slice(0, MAX_TITLE) });
  });
  ipcMain.handle(HistoryChannel.remove, (_event, id: string) => {
    if (typeof id !== "string") throw new Error("Missing history id.");
    return store.remove(id);
  });
  ipcMain.handle(HistoryChannel.clear, () => store.clear());
}

function validateEntry(entry: NewHistoryEntry): void {
  if (typeof entry !== "object" || entry === null) throw new Error("Missing history entry.");
  const { title, bits, rows, text } = entry;
  if (typeof title !== "string") throw new Error("Invalid title.");
  if (!Number.isInteger(rows) || rows < 1 || rows > 0xffff) throw new Error("Invalid height.");
  if (!(bits instanceof Uint8Array) || bits.length !== rows * BYTES_PER_ROW) {
    throw new Error("Invalid image data.");
  }
  if (text !== undefined && !isHistoryText(text)) throw new Error("Invalid text.");
}

function isHistoryText(value: HistoryText): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof value.text === "string" &&
    value.text.length <= MAX_TEXT &&
    isTextSettings(value.settings)
  );
}

function isTextSettings(value: TextSettings): boolean {
  return (
    typeof value === "object" &&
    value !== null &&
    FONT_IDS.includes(value.font) &&
    TEXT_ALIGNS.includes(value.align) &&
    typeof value.bold === "boolean" &&
    typeof value.fit === "boolean" &&
    Number.isInteger(value.sizePt) &&
    value.sizePt >= TEXT_SIZE_PT.min &&
    value.sizePt <= TEXT_SIZE_PT.max
  );
}
