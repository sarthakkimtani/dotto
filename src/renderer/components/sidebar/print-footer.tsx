import { Printer } from "lucide-react";

import type { PrintProgress } from "@shared/printer";
import { DOTS_PER_MM, PRINT_SPEED_MM_PER_S } from "@shared/protocol";
import { Button } from "@/components/ui/button";

interface PrintFooterProps {
  rows: number | null;
  emptyNote: string;
  feedDots: number;
  connected: boolean;
  job: PrintProgress | null;
  head: number | null;
  onPrint: () => void;
}

const shortcut = window.dotto.platform === "darwin" ? "⌘P" : "Ctrl P";

export const PrintFooter = ({
  rows,
  emptyNote,
  feedDots,
  connected,
  job,
  head,
  onPrint,
}: PrintFooterProps) => {
  const lengthMm = rows === null ? null : (rows + feedDots) / DOTS_PER_MM;
  const note = rows === null ? emptyNote : !connected ? "Connect a printer to print" : null;

  return (
    <div className="shrink-0 border-t border-hairline p-4">
      <div className="mb-3 flex h-4 items-baseline justify-between text-xs text-muted-foreground tabular-nums">
        {note ? (
          <span>{note}</span>
        ) : (
          lengthMm !== null && (
            <>
              <span>
                {lengthMm < 1000
                  ? `${Math.round(lengthMm)} mm`
                  : `${(lengthMm / 1000).toFixed(2)} m`}{" "}
                of paper
              </span>
              <span>about {Math.max(1, Math.round(lengthMm / PRINT_SPEED_MM_PER_S))} s</span>
            </>
          )
        )}
      </div>
      <Button
        size="lg"
        className="relative h-9 w-full overflow-hidden text-[13px] shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_1px_2px_rgb(0_0_0/0.15)] disabled:bg-black/6 disabled:text-muted-foreground disabled:opacity-100 disabled:shadow-none dark:disabled:bg-white/[0.07]"
        disabled={note !== null || job !== null}
        onClick={onPrint}
      >
        {job && (
          <span
            aria-hidden
            className="absolute inset-y-0 left-0 bg-white/20"
            style={{ width: `${(job.phase === "sending" ? 0 : (head ?? 0)) * 100}%` }}
          />
        )}
        <span className="relative flex items-center gap-2">
          <Printer strokeWidth={1.75} />
          {job ? (job.phase === "sending" ? "Sending…" : "Printing…") : "Print"}
        </span>
        {!job && (
          <span className="absolute right-3 text-[11px] font-normal opacity-70">{shortcut}</span>
        )}
      </Button>
    </div>
  );
};
