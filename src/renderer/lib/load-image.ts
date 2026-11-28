import { HEAD_WIDTH } from "@shared/protocol";
import type { GrayImage } from "@/lib/dither";

const MAX_ROWS = 0xffff;

export async function loadGray(blob: Blob): Promise<GrayImage> {
  const bitmap = await createImageBitmap(blob);
  try {
    const width = HEAD_WIDTH;
    const height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width));
    if (height > MAX_ROWS) throw new Error("It's too long to print in one go.");

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Couldn't prepare the image.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);
    return toGray(ctx.getImageData(0, 0, width, height));
  } finally {
    bitmap.close();
  }
}

export function toGray({ width, height, data: rgba }: ImageData): GrayImage {
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) {
    const o = i * 4;
    // ITU-R 601 luma, as PIL's "L" conversion in smolprint.py.
    data[i] = (rgba[o] * 299 + rgba[o + 1] * 587 + rgba[o + 2] * 114) / 1000;
  }
  return { width, height, data };
}
