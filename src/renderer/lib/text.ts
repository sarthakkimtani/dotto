import { DOTS_PER_MM, HEAD_WIDTH } from "@shared/protocol";
import { type BitImage, threshold } from "@/lib/dither";
import { fontFamily } from "@/lib/fonts";
import { toGray } from "@/lib/load-image";
import type { TextAlign, TextSettings } from "@/stores/composer";

const LINE_HEIGHT = 1.2;
const MAX_ROWS = 0xffff;
const FIT_MIN_DOTS = 16;
const FIT_MAX_DOTS = 640;

/** Styles shared by the on-paper editor and the layout mirror, in printer dots. */
export interface TextCss {
  width: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  lineHeight: string;
  textAlign: TextAlign;
  whiteSpace: "pre-wrap" | "pre";
  overflowWrap: "break-word" | "normal";
}

export interface TextPrint {
  /** Null when there is nothing to print. */
  image: BitImage | null;
  css: TextCss;
  /** Height of the editor's text block in dots, including blank lines at the end. */
  height: number;
  sizeDots: number;
}

interface Line {
  text: string;
  x: number;
  index: number;
}

export function ptToDots(pt: number): number {
  return Math.round(((pt * 25.4) / 72) * DOTS_PER_MM);
}

export function dotsToPt(dots: number): number {
  return (dots / DOTS_PER_MM / 25.4) * 72;
}

export function fontString(settings: TextSettings, sizeDots: number): string {
  return `${settings.bold ? 700 : 400} ${sizeDots}px "${fontFamily(settings.font)}"`;
}

/** Fonts must be loaded first, or the layout uses a fallback. */
export function composeText(text: string, settings: TextSettings): TextPrint {
  const sizeDots = settings.fit ? fitSize(text, settings) : ptToDots(settings.sizePt);
  const css: TextCss = {
    width: `${HEAD_WIDTH}px`,
    fontFamily: `"${fontFamily(settings.font)}"`,
    fontSize: `${sizeDots}px`,
    fontWeight: settings.bold ? "700" : "400",
    lineHeight: String(LINE_HEIGHT),
    textAlign: settings.align,
    whiteSpace: settings.fit ? "pre" : "pre-wrap",
    overflowWrap: settings.fit ? "normal" : "break-word",
  };
  const lineHeight = sizeDots * LINE_HEIGHT;
  const { lines, height } = layout(text, css, lineHeight);
  // Blank lines at the end don't print, so the paper stops after the last word.
  const inked = lines.filter((line) => line.text.trim());
  const last = Math.max(-1, ...inked.map((line) => line.index));
  const image =
    last < 0
      ? null
      : render(inked, Math.min(Math.ceil((last + 1) * lineHeight), MAX_ROWS), settings, sizeDots);
  return { image, css, height, sizeDots };
}

function fitSize(text: string, settings: TextSettings): number {
  const lines = text.split("\n").filter((line) => line.trim());
  if (lines.length === 0) return ptToDots(settings.sizePt);
  const ctx = context(1, 1);
  ctx.font = fontString(settings, 100);
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
  const size = Math.floor(((100 * HEAD_WIDTH) / widest) * 0.99);
  return Math.min(Math.max(size, FIT_MIN_DOTS), FIT_MAX_DOTS);
}

let mirror: HTMLDivElement | null = null;
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

// Line breaks come from the browser's own layout, so the print wraps exactly like the editor.
function layout(text: string, css: TextCss, lineHeight: number): { lines: Line[]; height: number } {
  if (!mirror) {
    mirror = document.createElement("div");
    mirror.setAttribute("aria-hidden", "true");
    Object.assign(mirror.style, {
      position: "fixed",
      top: "0",
      left: "-10000px",
      visibility: "hidden",
      pointerEvents: "none",
    });
    document.body.append(mirror);
  }
  Object.assign(mirror.style, css);
  // The zero-width space keeps a trailing empty line, as the editor shows it.
  mirror.textContent = `${text}​`;
  const node = mirror.firstChild;
  const origin = mirror.getBoundingClientRect();
  const height = Math.min(Math.ceil(origin.height), MAX_ROWS);
  if (!(node instanceof Text)) return { lines: [], height };

  const range = document.createRange();
  const lines: Line[] = [];
  let start = 0;
  let end = 0;
  let current: Omit<Line, "text"> | null = null;
  function flush(): void {
    if (current) lines.push({ ...current, text: text.slice(start, end) });
    current = null;
  }

  for (const { segment, index } of graphemes.segment(text)) {
    if (segment === "\n") {
      flush();
      continue;
    }
    range.setStart(node, index);
    range.setEnd(node, index + segment.length);
    const rect = range.getClientRects()[0];
    if (!rect) continue;
    const line = Math.floor((rect.top + rect.height / 2 - origin.top) / lineHeight);
    if (!current || line !== current.index) {
      flush();
      current = { x: rect.left - origin.left, index: line };
      start = index;
    }
    end = index + segment.length;
  }
  flush();
  return { lines, height };
}

function render(lines: Line[], height: number, settings: TextSettings, sizeDots: number): BitImage {
  const ctx = context(HEAD_WIDTH, height);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, HEAD_WIDTH, height);
  ctx.fillStyle = "#000";
  ctx.font = fontString(settings, sizeDots);
  ctx.textBaseline = "alphabetic";

  // CSS centres the font's ascent + descent within each line box.
  const metrics = ctx.measureText("Hg");
  const ascent = metrics.fontBoundingBoxAscent;
  const leading = (sizeDots * LINE_HEIGHT - ascent - metrics.fontBoundingBoxDescent) / 2;
  for (const line of lines) {
    ctx.fillText(line.text, line.x, line.index * sizeDots * LINE_HEIGHT + leading + ascent);
  }
  return threshold(toGray(ctx.getImageData(0, 0, HEAD_WIDTH, height)), (p) => p < 128);
}

let canvas: HTMLCanvasElement | null = null;

function context(width: number, height: number): CanvasRenderingContext2D {
  canvas ??= document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Couldn't prepare the text.");
  return ctx;
}
