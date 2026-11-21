import type { PrintRequest } from "./printer";
import { BYTES_PER_ROW, HEAD_WIDTH } from "./protocol";

export type TestPrint = Pick<PrintRequest, "bits" | "rows">;

// A grey or mottled solid block means the density command wasn't applied.
export function testPattern(): TestPrint {
  const rows = 288;
  const bits = new Uint8Array(rows * BYTES_PER_ROW);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < HEAD_WIDTH; x++) {
      const border = x < 6 || x >= HEAD_WIDTH - 6 || y < 6 || y >= rows - 6;
      const inner = x >= 24 && x < HEAD_WIDTH - 24;
      const solid = inner && y >= 24 && y < 96;
      const stripes = inner && y >= 120 && y < 192 && ((x >> 2) & 1) === 0;
      const checker = inner && y >= 216 && y < 264 && ((x >> 3) + (y >> 3)) % 2 === 0;
      if (border || solid || stripes || checker) {
        bits[y * BYTES_PER_ROW + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }
  return { bits, rows };
}

export function solidBar(rows: number): TestPrint {
  return { bits: new Uint8Array(rows * BYTES_PER_ROW).fill(0xff), rows };
}
