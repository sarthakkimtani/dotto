import { toast } from "sonner";

import type { HistoryEntry } from "@shared/history";
import { type Density, DOTS_PER_MM, TEAR_BAR_DOTS } from "@shared/protocol";
import { testPattern } from "@shared/test-pattern";
import type { BitImage } from "@/lib/dither";
import { historyBits, recordPrint } from "@/lib/history";
import { useComposer } from "@/stores/composer";
import { useJob } from "@/stores/job";

import { loadGray } from "./load-image";

export async function openImage(blob: Blob, name: string): Promise<void> {
  const { setKind, setLoading, setSource } = useComposer.getState();
  setKind("image");
  setLoading(true);
  try {
    setSource({ name, gray: await loadGray(blob) });
  } catch (error) {
    setLoading(false);
    toast.error("Couldn't open that image", {
      description: error instanceof Error ? error.message : undefined,
    });
  }
}

export function clearImage(): void {
  useComposer.getState().setSource(null);
}

/** Prints what's being composed and keeps it in History. */
export async function printBits(image: BitImage): Promise<void> {
  const { kind, text, textSettings, source } = useComposer.getState();
  if (!(await send(image))) return;
  await recordPrint(
    kind === "text"
      ? { ...image, title: textTitle(text), text: { text: text.trimEnd(), settings: textSettings } }
      : { ...image, title: source?.name ?? "Image" },
  );
}

export async function reprint(entry: HistoryEntry): Promise<void> {
  const bits = await historyBits(entry.id);
  if (!bits) {
    toast.error("Couldn't find that print", { description: "Its saved copy is missing." });
    return;
  }
  const image = { bits, rows: entry.rows };
  if (await send(image)) await recordPrint({ ...image, title: entry.title, text: entry.text });
}

export function editText({ text }: HistoryEntry): void {
  if (!text) return;
  const { setKind, setText, updateTextSettings } = useComposer.getState();
  setKind("text");
  setText(text.text);
  updateTextSettings(text.settings);
}

export async function printTestPage(): Promise<void> {
  await send(testPattern(), 2);
}

/** Prints with the current darkness and feed. Resolves to whether the printer took it. */
async function send(image: BitImage, density?: Density): Promise<boolean> {
  const { darkness, feedMm } = useComposer.getState().settings;
  const { setPrinting } = useJob.getState();
  setPrinting(image);
  try {
    const result = await window.dotto.printer.print({
      bits: image.bits,
      rows: image.rows,
      density: density ?? darkness,
      feedDots: TEAR_BAR_DOTS + Math.round(feedMm * DOTS_PER_MM),
    });
    if (!result.ok) {
      toast.error("Couldn't print", {
        description: result.error.message,
        duration: 20_000,
        action: { label: "Show log", onClick: () => void window.dotto.printer.showLog() },
      });
      return false;
    }
    if (!result.value.confirmed) {
      toast.warning("The printer didn't confirm the print", {
        description: "Check the paper; it may still have printed.",
      });
    }
    return true;
  } finally {
    setPrinting(null);
  }
}

function textTitle(text: string): string {
  const line = text.split("\n").find((l) => l.trim()) ?? "";
  return line.trim().slice(0, 80) || "Text";
}

export function firstImage(files: FileList | null | undefined): File | null {
  for (const file of files ?? []) {
    if (file.type.startsWith("image/")) return file;
  }
  return null;
}
