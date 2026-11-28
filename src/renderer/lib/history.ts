import { toast } from "sonner";

import type { HistoryEntry, NewHistoryEntry } from "@shared/history";
import { useHistory } from "@/stores/history";

const bitsCache = new Map<string, Promise<Uint8Array | null>>();

export async function refreshHistory(): Promise<void> {
  try {
    useHistory.getState().setEntries(await window.dotto.history.list());
  } catch (error) {
    console.error("[history] couldn't load:", error);
    useHistory.getState().setEntries([]);
  }
}

export async function recordPrint(entry: NewHistoryEntry): Promise<void> {
  try {
    await window.dotto.history.add(entry);
    await refreshHistory();
  } catch (error) {
    console.error("[history] couldn't save:", error);
    toast.error("Couldn't save the print to History");
  }
}

export function historyBits(id: string): Promise<Uint8Array | null> {
  let bits = bitsCache.get(id);
  if (!bits) {
    bits = window.dotto.history.bits(id).catch(() => null);
    bitsCache.set(id, bits);
    void bits.then((found) => {
      if (!found) bitsCache.delete(id);
    });
  }
  return bits;
}

export async function removeFromHistory(entry: HistoryEntry): Promise<void> {
  const { entries, setEntries } = useHistory.getState();
  setEntries(entries.filter((e) => e.id !== entry.id));
  bitsCache.delete(entry.id);
  try {
    await window.dotto.history.remove(entry.id);
  } catch {
    toast.error("Couldn't remove it from History");
    await refreshHistory();
  }
}

export async function clearHistory(): Promise<void> {
  useHistory.getState().setEntries([]);
  bitsCache.clear();
  try {
    await window.dotto.history.clear();
  } catch {
    toast.error("Couldn't clear History");
    await refreshHistory();
  }
}
