import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { Density } from "@shared/protocol";
import type { DitherMode, GrayImage } from "@/lib/dither";

export interface PrintSettings {
  mode: DitherMode;
  /** -100…100; 0 leaves the image as is. */
  brightness: number;
  darkness: Density;
  feedMm: number;
}

export interface Source {
  name: string;
  gray: GrayImage;
}

interface ComposerState {
  source: Source | null;
  loading: boolean;
  settings: PrintSettings;
  setSource: (source: Source | null) => void;
  setLoading: (loading: boolean) => void;
  updateSettings: (patch: Partial<PrintSettings>) => void;
}

export const DEFAULT_SETTINGS: PrintSettings = {
  mode: "photo",
  brightness: 0,
  darkness: 2,
  feedMm: 17,
};

export const useComposer = create<ComposerState>()(
  persist(
    (set) => ({
      source: null,
      loading: false,
      settings: DEFAULT_SETTINGS,
      setSource: (source) => set({ source, loading: false }),
      setLoading: (loading) => set({ loading }),
      updateSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
    }),
    {
      name: "dotto.composer",
      partialize: (state) => ({ settings: state.settings }),
      merge: (saved, current) => ({
        ...current,
        settings: { ...DEFAULT_SETTINGS, ...(saved as Pick<ComposerState, "settings">)?.settings },
      }),
    },
  ),
);
