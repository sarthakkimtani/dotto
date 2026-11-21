import { ImageIcon, RefreshCw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { BitImage } from "@/lib/dither";

import { Paper } from "./paper";
import { type Led, PrinterSlot } from "./printer-slot";

interface StageProps {
  image: BitImage | null;
  fileName: string | null;
  loading: boolean;
  dragging: boolean;
  feedDots: number;
  head: number | null;
  led: Led;
  busy: boolean;
  onOpen: () => void;
  onClear: () => void;
}

export const Stage = ({ fileName, busy, onOpen, onClear, led, ...paper }: StageProps) => {
  return (
    <section className="relative flex min-w-0 flex-1 flex-col desk-dots bg-fixed">
      <header className="flex h-12 shrink-0 items-center justify-center px-4 drag">
        {fileName && (
          <div className="flex max-w-[60%] items-center gap-1.5 rounded-full border border-hairline bg-background/80 py-0.5 pr-0.5 pl-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.05)] backdrop-blur-md no-drag">
            <ImageIcon className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate text-xs font-medium">{fileName}</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="rounded-full"
                  onClick={onOpen}
                  disabled={busy}
                  aria-label="Replace image"
                >
                  <RefreshCw />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Replace</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="-ml-1 rounded-full"
                  onClick={onClear}
                  disabled={busy}
                  aria-label="Remove image"
                >
                  <X />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Remove</TooltipContent>
            </Tooltip>
          </div>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex flex-col items-center px-8 pb-20">
          {/* The paper scrolls up under the slot, as if feeding back in. */}
          <div className="sticky top-0 z-10 desk-dots bg-fixed pt-5">
            <PrinterSlot led={led} />
          </div>
          <Paper {...paper} onOpen={onOpen} />
        </div>
      </div>
    </section>
  );
};
