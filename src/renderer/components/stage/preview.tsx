import { useLayoutEffect, useRef } from "react";
import { cn } from "cn";

import { HEAD_WIDTH } from "@shared/protocol";
import type { BitImage } from "@/lib/dither";
import { drawBits } from "@/lib/draw-bits";

/** CSS px per printer dot: on a 2× display, one dot is one device pixel. */
export const SCALE = 0.5;

export const Preview = ({ image, head }: { image: BitImage; head: number | null }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const height = image.rows * SCALE;

  useLayoutEffect(() => {
    if (canvasRef.current) drawBits(canvasRef.current, image.bits, image.rows);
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
