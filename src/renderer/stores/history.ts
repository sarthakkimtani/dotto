import { create } from "zustand";

import type { HistoryEntry } from "@shared/history";

interface HistoryState {
  entries: HistoryEntry[];
  loaded: boolean;
  setEntries: (entries: HistoryEntry[]) => void;
}

export const useHistory = create<HistoryState>()((set) => ({
  entries: [],
  loaded: false,
  setEntries: (entries) => set({ entries, loaded: true }),
}));
