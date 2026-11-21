import { useSyncExternalStore } from "react";

import type { PrinterSnapshot } from "@shared/printer";

const listeners = new Set<() => void>();
let current: PrinterSnapshot | null = null;
let started = false;

function update(snapshot: PrinterSnapshot): void {
  current = snapshot;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  if (!started) {
    started = true;
    window.dotto.printer.onChange(update);
    // A change pushed before this resolves is newer, so keep it.
    void window.dotto.printer.getSnapshot().then((snapshot) => {
      if (!current) update(snapshot);
    });
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrinter(): PrinterSnapshot | null {
  return useSyncExternalStore(subscribe, () => current);
}
