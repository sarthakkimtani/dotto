export const FONT_IDS = ["sans", "serif", "mono", "grotesk", "hand"] as const;
export type FontId = (typeof FONT_IDS)[number];

export const TEXT_ALIGNS = ["left", "center", "right"] as const;
export type TextAlign = (typeof TEXT_ALIGNS)[number];

export const TEXT_SIZE_PT = { min: 6, max: 72 } as const;

export interface TextSettings {
  font: FontId;
  sizePt: number;
  bold: boolean;
  align: TextAlign;
  /** Size each print so its longest line fills the paper width. */
  fit: boolean;
}
