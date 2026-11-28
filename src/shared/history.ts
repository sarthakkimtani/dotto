import type { TextSettings } from "./text";

export const MAX_HISTORY = 100;

export interface HistoryText {
  text: string;
  settings: TextSettings;
}

export interface HistoryEntry {
  id: string;
  /** Epoch ms of the latest print. */
  printedAt: number;
  title: string;
  rows: number;
  /** Set for typed text, so it can be edited again. */
  text?: HistoryText;
}

export interface NewHistoryEntry {
  title: string;
  /** rows × 72 bytes, as printed. */
  bits: Uint8Array;
  rows: number;
  text?: HistoryText;
}

export const HistoryChannel = {
  list: "history:list",
  bits: "history:bits",
  add: "history:add",
  remove: "history:remove",
  clear: "history:clear",
} as const;
