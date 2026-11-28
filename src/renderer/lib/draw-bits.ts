import { BYTES_PER_ROW, HEAD_WIDTH } from "@shared/protocol";

const INK = 0xff1c1a19; // ABGR

/** Draws the first `rows` rows of a 1-bit print at one canvas pixel per dot. */
export function drawBits(canvas: HTMLCanvasElement, bits: Uint8Array, rows: number): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || rows < 1) return;
  canvas.width = HEAD_WIDTH;
  canvas.height = rows;
  const pixels = ctx.createImageData(HEAD_WIDTH, rows);
  const out = new Uint32Array(pixels.data.buffer);
  const end = Math.min(bits.length, rows * BYTES_PER_ROW);
  for (let i = 0; i < end; i++) {
    const byte = bits[i];
    if (byte === 0) continue;
    for (let b = 0; b < 8; b++) {
      if (byte & (0x80 >> b)) out[i * 8 + b] = INK;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}
