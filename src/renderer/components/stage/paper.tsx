import { ImagePlus } from "lucide-react";

import { HEAD_WIDTH } from "@shared/protocol";
import { Spinner } from "@/components/ui/spinner";
import type { BitImage } from "@/lib/dither";
import type { TextPrint } from "@/lib/text";
import type { ComposeKind } from "@/stores/composer";

import { Preview, SCALE } from "./preview";
import { TextEditor } from "./text-editor";

/** 58 mm paper around the 48 mm printable width, at 6 px/mm. */
const MARGIN = 30;
const LEAD = 18;
const TOOTH = 9;

interface PaperProps {
  kind: ComposeKind;
  image: BitImage | null;
  printing: BitImage | null;
  textPrint: TextPrint;
  busy: boolean;
  loading: boolean;
  dragging: boolean;
  feedDots: number;
  head: number | null;
  onOpen: () => void;
}

export const Paper = ({
  kind,
  image,
  printing,
  textPrint,
  busy,
  loading,
  dragging,
  feedDots,
  head,
  onOpen,
}: PaperProps) => {
  return (
    <div className="-mt-2.75 animate-[paper-in_500ms_cubic-bezier(0.2,0.8,0.2,1)] filter-[drop-shadow(0_1px_1px_rgb(0_0_0/0.07))_drop-shadow(0_14px_22px_rgb(0_0_0/0.13))]">
      <div
        className="relative bg-paper torn-edge"
        style={{
          width: HEAD_WIDTH * SCALE + MARGIN * 2,
          padding: `${LEAD}px ${MARGIN}px ${(printing ?? image) ? feedDots * SCALE + TOOTH : TOOTH}px`,
          transition: "padding-bottom 200ms ease-out",
        }}
      >
        {/* Shade where the paper curls out of the slot. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-7 bg-linear-to-b from-black/9 to-transparent" />

        {printing && printing !== image ? (
          <Preview image={printing} head={head} />
        ) : kind === "text" ? (
          <TextEditor print={textPrint} head={head} busy={busy} />
        ) : image ? (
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
