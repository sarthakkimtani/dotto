import { type ReactNode, useEffect, useRef, useState } from "react";
import { History, PencilLine, Printer, Trash2 } from "lucide-react";

import type { HistoryEntry } from "@shared/history";
import { DOTS_PER_MM, HEAD_WIDTH } from "@shared/protocol";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { usePrinter } from "@/hooks/use-printer";
import { editText, reprint } from "@/lib/actions";
import { drawBits } from "@/lib/draw-bits";
import { clearHistory, historyBits, refreshHistory, removeFromHistory } from "@/lib/history";
import { useHistory } from "@/stores/history";

const THUMB_WIDTH = 56;
const THUMB_MAX_HEIGHT = 72;
const THUMB_MAX_ROWS = Math.round((THUMB_MAX_HEIGHT * HEAD_WIDTH) / THUMB_WIDTH);

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "long" });
const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const fullDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export const HistorySheet = () => {
  const [open, setOpen] = useState(false);
  const entries = useHistory((s) => s.entries);
  const loaded = useHistory((s) => s.loaded);
  const snapshot = usePrinter();
  const canPrint = snapshot?.connection === "connected" && snapshot.job === null;

  useEffect(() => {
    if (open) void refreshHistory();
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <SheetTrigger asChild>
            <Button size="icon-sm" variant="ghost" className="no-drag" aria-label="History">
              <History />
            </Button>
          </SheetTrigger>
        </TooltipTrigger>
        <TooltipContent>History</TooltipContent>
      </Tooltip>

      <SheetContent
        className="w-85 gap-0 no-drag sm:max-w-none"
        showCloseButton={window.dotto.platform !== "win32"}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <SheetHeader className="border-b border-hairline px-5 pt-5 pb-4">
          <SheetTitle>History</SheetTitle>
          <SheetDescription className="text-xs">
            {entries.length > 0
              ? `${entries.length} ${entries.length === 1 ? "print" : "prints"}, kept on this computer`
              : "Prints you make are kept on this computer"}
          </SheetDescription>
        </SheetHeader>

        {loaded && entries.length === 0 ? (
          <EmptyHistory />
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="flex flex-col gap-4 px-3 py-3">
              {groupByDay(entries).map((group) => (
                <section key={group.label} className="flex flex-col gap-0.5">
                  <h3 className="px-2 pb-1 text-[11px] font-medium text-muted-foreground">
                    {group.label}
                  </h3>
                  {group.entries.map((entry) => (
                    <HistoryItem
                      key={entry.id}
                      entry={entry}
                      canPrint={canPrint}
                      onDone={() => setOpen(false)}
                    />
                  ))}
                </section>
              ))}
            </div>
          </div>
        )}

        {entries.length > 0 && (
          <div className="flex justify-end border-t border-hairline px-3 py-2.5">
            <ClearHistory />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};

const HistoryItem = ({
  entry,
  canPrint,
  onDone,
}: {
  entry: HistoryEntry;
  canPrint: boolean;
  onDone: () => void;
}) => {
  const lengthMm = Math.round(entry.rows / DOTS_PER_MM);

  return (
    <div className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-black/4 dark:hover:bg-white/5">
      <Thumbnail entry={entry} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate font-medium">{entry.title}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {timeFormat.format(entry.printedAt)} · {lengthMm} mm
        </span>
      </div>
      <div className="flex shrink-0 items-center opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        {entry.text && (
          <ItemAction
            label="Edit"
            onClick={() => {
              editText(entry);
              onDone();
            }}
          >
            <PencilLine />
          </ItemAction>
        )}
        <ItemAction label="Remove" onClick={() => void removeFromHistory(entry)}>
          <Trash2 />
        </ItemAction>
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* A span keeps the tooltip working while the button is disabled. */}
          <span>
            <Button
              size="sm"
              variant="secondary"
              disabled={!canPrint}
              onClick={() => {
                onDone();
                void reprint(entry);
              }}
            >
              <Printer />
              Print
            </Button>
          </span>
        </TooltipTrigger>
        <TooltipContent>
          {canPrint ? "Print it again" : "Connect a printer to print"}
        </TooltipContent>
      </Tooltip>
    </div>
  );
};

const ItemAction = ({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) => {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="icon-xs"
          variant="ghost"
          className="text-muted-foreground"
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
};

const Thumbnail = ({ entry }: { entry: HistoryEntry }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rows = Math.min(entry.rows, THUMB_MAX_ROWS);
  const height = Math.max(8, Math.round((rows * THUMB_WIDTH) / HEAD_WIDTH));

  useEffect(() => {
    let cancelled = false;
    void historyBits(entry.id).then((bits) => {
      if (!cancelled && bits && canvasRef.current) {
        drawBits(canvasRef.current, bits, rows);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [entry.id, rows]);

  return (
    <div className="flex h-18 w-17 shrink-0 items-center justify-center rounded-md bg-black/4 dark:bg-white/5">
      <div
        className="bg-paper px-0.75 pt-0.75 pb-1 shadow-[0_0.5px_1.5px_rgb(0_0_0/0.18)] torn-edge [--tooth:4px]"
        style={{ width: THUMB_WIDTH + 6 }}
      >
        <canvas ref={canvasRef} className="block" style={{ width: THUMB_WIDTH, height }} />
      </div>
    </div>
  );
};

const ClearHistory = () => {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="xs" variant="ghost" className="text-muted-foreground">
          Clear history
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Clear History?</AlertDialogTitle>
          <AlertDialogDescription>
            Every saved print is removed from this computer. This can't be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => void clearHistory()}>
            Clear
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

const EmptyHistory = () => {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-10 pb-16 text-center">
      <History className="size-6 text-muted-foreground/70" strokeWidth={1.5} />
      <div className="flex flex-col gap-1">
        <span className="font-medium">Nothing printed yet</span>
        <span className="text-xs text-muted-foreground">
          Everything you print shows up here, ready to print again.
        </span>
      </div>
    </div>
  );
};

function groupByDay(entries: HistoryEntry[]): { label: string; entries: HistoryEntry[] }[] {
  const groups: { label: string; entries: HistoryEntry[] }[] = [];
  for (const entry of entries) {
    const label = dayLabel(entry.printedAt);
    const last = groups.at(-1);
    if (last?.label === label) last.entries.push(entry);
    else groups.push({ label, entries: [entry] });
  }
  return groups;
}

function dayLabel(time: number): string {
  const day = startOfDay(time);
  const today = startOfDay(Date.now());
  const days = Math.round((today - day) / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return weekdayFormat.format(time);
  if (new Date(time).getFullYear() === new Date().getFullYear()) return dateFormat.format(time);
  return fullDateFormat.format(time);
}

function startOfDay(time: number): number {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}
