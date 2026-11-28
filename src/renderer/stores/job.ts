import { create } from "zustand";

import type { BitImage } from "@/lib/dither";

interface JobState {
  /** What is on its way to the printer, which may differ from what's being composed. */
  printing: BitImage | null;
  setPrinting: (printing: BitImage | null) => void;
}

export const useJob = create<JobState>()((set) => ({
  printing: null,
  setPrinting: (printing) => set({ printing }),
}));
