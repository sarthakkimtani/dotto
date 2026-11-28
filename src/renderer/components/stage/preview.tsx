import { useLayoutEffect, useRef } from "react";
import { cn } from "cn";

import { HEAD_WIDTH } from "@shared/protocol";
import type { BitImage } from "@/lib/dither";

/** CSS px per printer dot: on a 2× display, one dot is one device pixel. */
export const SCALE = 0.5;
const INK = 0xff1c1a19; // ABGR

export const Preview = ({ image, head }: { image: BitImage; head: number | null }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const height = image.rows * SCALE;

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = HEAD_WIDTH;
    canvas.height = image.rows;
    const pixels = ctx.createImageData(HEAD_WIDTH, image.rows);
    const out = new Uint32Array(pixels.data.buffer);
    const { bits } = image;
    for (let i = 0; i < bits.length; i++) {
      const byte = bits[i];
      if (byte === 0) continue;
      for (let b = 0; b < 8; b++) {
        if (byte & (0x80 >> b)) out[i * 8 + b] = INK;
      }
    }
    ctx.putImageData(pixels, 0, 0);
  }, [image]);

  return (
    <div className="relative" style={{ height }}>
      <canvas ref={canvasRef} className="block" style={{ width: HEAD_WIDTH * SCALE, height }} />
      <div
        className={cn(
          "pointer-events-none absolute -inset-x-7.5 bottom-0 transition-opacity duration-500",
          head === null ? "opacity-0" : "opacity-100",
        )}
        style={{ top: (head ?? 1) * height }}
      >
        <div className="absolute inset-0 bg-paper/75" />
        <div className="absolute inset-x-0 top-0 h-px bg-primary shadow-[0_0_10px_2px] shadow-primary/50" />
      </div>
    </div>
  );
};
