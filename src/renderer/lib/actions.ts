import { toast } from "sonner";

import type { PrintRequest } from "@shared/printer";
import { DOTS_PER_MM } from "@shared/protocol";
import { testPattern } from "@shared/test-pattern";
import type { BitImage } from "@/lib/dither";
import { useComposer } from "@/stores/composer";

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

export function printBits(image: BitImage): Promise<void> {
  const { darkness, feedMm } = useComposer.getState().settings;
  return send({
    bits: image.bits,
    rows: image.rows,
    density: darkness,
    feedDots: Math.round(feedMm * DOTS_PER_MM),
  });
}

export function printTestPage(): Promise<void> {
  return send({ ...testPattern(), density: 2 });
}

async function send(request: PrintRequest): Promise<void> {
  const result = await window.dotto.printer.print(request);
  if (!result.ok) {
    toast.error("Couldn't print", { description: result.error.message });
  } else if (!result.value.confirmed) {
    toast.warning("The printer didn't confirm the print", {
      description: "Check the paper; it may still have printed.",
    });
  }
}

export function firstImage(files: FileList | null | undefined): File | null {
  for (const file of files ?? []) {
    if (file.type.startsWith("image/")) return file;
  }
  return null;
}
