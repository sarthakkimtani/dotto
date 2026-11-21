import { useLayoutEffect, useRef } from "react";
import { cn } from "cn";
import { ImagePlus } from "lucide-react";

import { HEAD_WIDTH } from "@shared/protocol";
import { Spinner } from "@/components/ui/spinner";
import type { BitImage } from "@/lib/dither";

/** CSS px per printer dot: on a 2× display, one dot is one device pixel. */
const SCALE = 0.5;
/** 58 mm paper around the 48 mm printable width, at 6 px/mm. */
const MARGIN = 30;
const LEAD = 18;
const TOOTH = 9;
const INK = 0xff1c1a19; // ABGR

interface PaperProps {
  image: BitImage | null;
  loading: boolean;
  dragging: boolean;
  feedDots: number;
  head: number | null;
  onOpen: () => void;
}

export const Paper = ({ image, loading, dragging, feedDots, head, onOpen }: PaperProps) => {
  return (
    <div className="-mt-2.75 animate-[paper-in_500ms_cubic-bezier(0.2,0.8,0.2,1)] filter-[drop-shadow(0_1px_1px_rgb(0_0_0/0.07))_drop-shadow(0_14px_22px_rgb(0_0_0/0.13))]">
      <div
        className="relative bg-paper torn-edge"
        style={{
          width: HEAD_WIDTH * SCALE + MARGIN * 2,
          padding: `${LEAD}px ${MARGIN}px ${image ? feedDots * SCALE + TOOTH : TOOTH}px`,
          transition: "padding-bottom 200ms ease-out",
        }}
      >
        {/* Shade where the paper curls out of the slot. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-7 bg-linear-to-b from-black/9 to-transparent" />

        {image ? (
          <Preview image={image} head={head} />
        ) : loading ? (
          <div className="flex h-75 items-center justify-center text-ink/35">
            <Spinner className="size-5" />
          </div>
        ) : (
          <EmptyState onOpen={onOpen} />
        )}

        {dragging && (
          <div className="pointer-events-none absolute inset-3 flex items-center justify-center rounded-lg border-[1.5px] border-dashed border-primary/70 bg-primary/6 text-[13px] font-medium text-primary">
            Drop to load it
          </div>
        )}
      </div>
    </div>
  );
};

const EmptyState = ({ onOpen }: { onOpen: () => void }) => {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-75 w-full flex-col items-center justify-center gap-3.5 rounded-md text-ink/40 transition-colors outline-none hover:text-ink/60 focus-visible:ring-2 focus-visible:ring-primary/50"
    >
      <ImagePlus
        className="size-7 transition-transform duration-300 group-hover:-translate-y-0.5"
        strokeWidth={1.25}
      />
      <span className="flex flex-col items-center gap-1">
        <span className="text-[13px] font-medium text-ink/80">Drop an image to print</span>
        <span className="text-xs text-ink/45">
          or paste it, or{" "}
          <span className="text-ink/70 underline decoration-ink/25 underline-offset-[3px]">
            choose a file
          </span>
        </span>
      </span>
    </button>
  );
};

const Preview = ({ image, head }: { image: BitImage; head: number | null }) => {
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
