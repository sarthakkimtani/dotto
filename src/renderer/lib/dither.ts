import { BYTES_PER_ROW, HEAD_WIDTH } from "@shared/protocol";

/** 8-bit grayscale, 0 = black, 255 = white, row-major. */
export interface GrayImage {
  width: number;
  height: number;
  data: Uint8Array;
}

export type DitherMode = "photo" | "text" | "bold";

export const DITHER_MODES: readonly { value: DitherMode; label: string }[] = [
  { value: "photo", label: "Photo" },
  { value: "text", label: "Text" },
  { value: "bold", label: "Bold" },
];

export interface BitImage {
  bits: Uint8Array;
  rows: number;
}

export interface ProcessOptions {
  mode: DitherMode;
  /** > 1 lightens (thermal paper prints dark). 1 = unchanged. */
  gamma?: number;
}

export function processImage(src: GrayImage, { mode, gamma = 1 }: ProcessOptions): BitImage {
  if (src.width !== HEAD_WIDTH) throw new Error(`Image must be ${HEAD_WIDTH} px wide`);
  let img = autoContrast(src, 0.01);
  if (gamma !== 1) img = applyGamma(img, gamma);
  img = unsharpMask(img, 1.2, 70, 2);
  switch (mode) {
    case "photo":
      return floydSteinberg(img);
    case "text":
      return threshold(img, (p) => p < 128);
    case "bold":
      return threshold(img, (p) => p <= 200);
  }
}

/** The darkest and lightest `cutoff` fraction clip to 0 and 255. */
export function autoContrast(img: GrayImage, cutoff: number): GrayImage {
  const { data } = img;
  const hist = new Uint32Array(256);
  for (let i = 0; i < data.length; i++) hist[data[i]]++;
  const cut = Math.floor(data.length * cutoff);

  let lo = 0;
  for (let acc = 0; lo < 255; lo++) {
    acc += hist[lo];
    if (acc > cut) break;
  }
  let hi = 255;
  for (let acc = 0; hi > 0; hi--) {
    acc += hist[hi];
    if (acc > cut) break;
  }
  if (hi <= lo) return img;

  const scale = 255 / (hi - lo);
  const map = new Uint8Array(256);
  for (let v = 0; v < 256; v++) map[v] = clamp(Math.round((v - lo) * scale));
  return mapLevels(img, map);
}

export function applyGamma(img: GrayImage, gamma: number): GrayImage {
  const map = new Uint8Array(256);
  for (let v = 0; v < 256; v++) map[v] = clamp(Math.round(255 * (v / 255) ** (1 / gamma)));
  return mapLevels(img, map);
}

export function unsharpMask(
  img: GrayImage,
  radius: number,
  percent: number,
  thresh: number,
): GrayImage {
  const { width: w, height: h, data } = img;
  const kernel = gaussianKernel(radius);
  const r = (kernel.length - 1) / 2;
  const tmp = new Float32Array(w * h);
  const blur = new Float32Array(w * h);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) {
        const xx = x + k < 0 ? 0 : x + k >= w ? w - 1 : x + k;
        s += data[row + xx] * kernel[k + r];
      }
      tmp[row + x] = s;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) {
        const yy = y + k < 0 ? 0 : y + k >= h ? h - 1 : y + k;
        s += tmp[yy * w + x] * kernel[k + r];
      }
      blur[y * w + x] = s;
    }
  }

  const out = new Uint8Array(w * h);
  const amount = percent / 100;
  for (let i = 0; i < out.length; i++) {
    const diff = data[i] - blur[i];
    out[i] = Math.abs(diff) >= thresh ? clamp(Math.round(data[i] + diff * amount)) : data[i];
  }
  return { width: w, height: h, data: out };
}

export function floydSteinberg(img: GrayImage): BitImage {
  const { width: w, height: h } = img;
  const err = new Float32Array(w * h);
  for (let i = 0; i < err.length; i++) err[i] = img.data[i];
  const black = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const old = err[i];
      const isBlack = old < 128;
      black[i] = isBlack ? 1 : 0;
      const e = old - (isBlack ? 0 : 255);
      if (x + 1 < w) err[i + 1] += (e * 7) / 16;
      if (y + 1 < h) {
        if (x > 0) err[i + w - 1] += (e * 3) / 16;
        err[i + w] += (e * 5) / 16;
        if (x + 1 < w) err[i + w + 1] += e / 16;
      }
    }
  }
  return pack(black, w, h);
}

export function threshold(img: GrayImage, isBlack: (p: number) => boolean): BitImage {
  const black = new Uint8Array(img.data.length);
  for (let i = 0; i < black.length; i++) black[i] = isBlack(img.data[i]) ? 1 : 0;
  return pack(black, img.width, img.height);
}

export function pack(black: Uint8Array, width: number, height: number): BitImage {
  if (width !== HEAD_WIDTH) throw new Error(`Image must be ${HEAD_WIDTH} px wide`);
  const bits = new Uint8Array(height * BYTES_PER_ROW);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (black[y * width + x]) bits[y * BYTES_PER_ROW + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return { bits, rows: height };
}

export function unpack({ bits, rows }: BitImage): GrayImage {
  const data = new Uint8Array(HEAD_WIDTH * rows);
  for (let i = 0; i < data.length; i++) {
    const x = i % HEAD_WIDTH;
    const y = (i - x) / HEAD_WIDTH;
    data[i] = bits[y * BYTES_PER_ROW + (x >> 3)] & (0x80 >> (x & 7)) ? 0 : 255;
  }
  return { width: HEAD_WIDTH, height: rows, data };
}

function gaussianKernel(sigma: number): Float32Array {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const k = new Float32Array(2 * r + 1);
  let sum = 0;
  for (let i = -r; i <= r; i++) {
    k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma));
    sum += k[i + r];
  }
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  return k;
}

function mapLevels(img: GrayImage, map: Uint8Array): GrayImage {
  const out = new Uint8Array(img.data.length);
  for (let i = 0; i < out.length; i++) out[i] = map[img.data[i]];
  return { width: img.width, height: img.height, data: out };
}

function clamp(v: number): number {
  return Math.min(Math.max(v, 0), 255);
}
