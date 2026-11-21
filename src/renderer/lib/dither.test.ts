import assert from "node:assert/strict";
import { test } from "vitest";

import { BYTES_PER_ROW, HEAD_WIDTH } from "@shared/protocol";

import { floydSteinberg, type GrayImage, pack, processImage, threshold, unpack } from "./dither";

function solid(value: number, height = 16): GrayImage {
  return { width: HEAD_WIDTH, height, data: new Uint8Array(HEAD_WIDTH * height).fill(value) };
}

function blackFraction(bits: Uint8Array): number {
  let n = 0;
  for (const b of bits) for (let i = 0; i < 8; i++) n += (b >> i) & 1;
  return n / (bits.length * 8);
}

test("pack is MSB first with 1 = black", () => {
  const mask = new Uint8Array(HEAD_WIDTH);
  mask[0] = 1;
  mask[9] = 1;
  const { bits, rows } = pack(mask, HEAD_WIDTH, 1);
  assert.equal(rows, 1);
  assert.equal(bits.length, BYTES_PER_ROW);
  assert.equal(bits[0], 0x80);
  assert.equal(bits[1], 0x40);
});

test("unpack inverts pack", () => {
  const mask = new Uint8Array(HEAD_WIDTH * 2).map((_, i) => (i % 3 === 0 ? 1 : 0));
  const gray = unpack(pack(mask, HEAD_WIDTH, 2));
  assert.ok(gray.data.every((v, i) => v === (mask[i] ? 0 : 255)));
});

test("Floyd–Steinberg keeps average tone", () => {
  assert.equal(blackFraction(floydSteinberg(solid(255)).bits), 0);
  assert.equal(blackFraction(floydSteinberg(solid(0)).bits), 1);
  const mid = blackFraction(floydSteinberg(solid(128, 64)).bits);
  assert.ok(Math.abs(mid - 0.5) < 0.02, `mid-grey printed ${mid}`);
});

test("text threshold is 128, bold threshold is 200", () => {
  assert.equal(blackFraction(threshold(solid(127), (p) => p < 128).bits), 1);
  assert.equal(blackFraction(threshold(solid(128), (p) => p < 128).bits), 0);
  // A flat image has no contrast to stretch, so processImage leaves its level alone.
  assert.equal(blackFraction(processImage(solid(190), { mode: "bold" }).bits), 1);
  assert.equal(blackFraction(processImage(solid(190), { mode: "text" }).bits), 0);
});

test("processImage output has the printer row layout", () => {
  const img = solid(200, 33);
  img.data.fill(0, 0, HEAD_WIDTH * 10);
  const out = processImage(img, { mode: "photo", gamma: 1.5 });
  assert.equal(out.rows, 33);
  assert.equal(out.bits.length, 33 * BYTES_PER_ROW);
});
