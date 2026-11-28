import { create } from "zustand";
import { persist } from "zustand/middleware";

import type { Density } from "@shared/protocol";
import type { DitherMode, GrayImage } from "@/lib/dither";
import type { FontId } from "@/lib/fonts";

export type ComposeKind = "image" | "text";

export type TextAlign = "left" | "center" | "right";

export interface PrintSettings {
  mode: DitherMode;
  /** -100…100; 0 leaves the image as is. */
  brightness: number;
  darkness: Density;
  feedMm: number;
}

export interface TextSettings {
  font: FontId;
  sizePt: number;
  bold: boolean;
  align: TextAlign;
  /** Size each print so its longest line fills the paper width. */
  fit: boolean;
}

export interface Source {
  name: string;
  gray: GrayImage;
}

interface Saved {
  kind?: ComposeKind;
  text?: string;
  settings?: Partial<PrintSettings>;
  textSettings?: Partial<TextSettings>;
}

interface ComposerState {
  kind: ComposeKind;
  source: Source | null;
  loading: boolean;
  text: string;
  settings: PrintSettings;
  textSettings: TextSettings;
  setKind: (kind: ComposeKind) => void;
  setSource: (source: Source | null) => void;
  setLoading: (loading: boolean) => void;
  setText: (text: string) => void;
  updateSettings: (patch: Partial<PrintSettings>) => void;
  updateTextSettings: (patch: Partial<TextSettings>) => void;
}

export const DEFAULT_SETTINGS: PrintSettings = {
  mode: "photo",
  brightness: 0,
  darkness: 2,
  feedMm: 17,
};

export const DEFAULT_TEXT_SETTINGS: TextSettings = {
  font: "sans",
  sizePt: 12,
  bold: false,
  align: "left",
  fit: false,
};

export const useComposer = create<ComposerState>()(
  persist(
    (set) => ({
      kind: "image",
      source: null,
      loading: false,
      text: "",
      settings: DEFAULT_SETTINGS,
      textSettings: DEFAULT_TEXT_SETTINGS,
      setKind: (kind) => set({ kind }),
      setSource: (source) => set({ source, loading: false }),
      setLoading: (loading) => set({ loading }),
      setText: (text) => set({ text }),
      updateSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),
      updateTextSettings: (patch) =>
        set((state) => ({ textSettings: { ...state.textSettings, ...patch } })),
    }),
    {
      name: "dotto.composer",
      partialize: (state): Saved => ({
        kind: state.kind,
        text: state.text,
        settings: state.settings,
        textSettings: state.textSettings,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Saved;
        return {
          ...current,
          kind: saved.kind ?? current.kind,
          text: saved.text ?? current.text,
          settings: { ...DEFAULT_SETTINGS, ...saved.settings },
          textSettings: { ...DEFAULT_TEXT_SETTINGS, ...saved.textSettings },
        };
      },
    },
  ),
);
