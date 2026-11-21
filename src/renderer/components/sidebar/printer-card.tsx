import { useState } from "react";
import { cn } from "cn";
import { BatteryFull, BatteryLow, BatteryMedium, BatteryWarning, Ellipsis } from "lucide-react";
import { toast } from "sonner";

import type { DiscoveredPrinter, PrinterSnapshot } from "@shared/printer";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import mark from "@/assets/mark.png";
import { printTestPage } from "@/lib/actions";
import { printerLabel } from "@/lib/printer-label";

type Tone = "off" | "ready" | "busy";

export const PrinterCard = ({ snapshot }: { snapshot: PrinterSnapshot }) => {
  const [searched, setSearched] = useState(false);
  const { adapter, connection, scanning, discovered, printer, job } = snapshot;
  const label = printer ? printerLabel(printer.info?.name ?? printer.name) : null;
  const bluetoothBlocked =
    adapter === "poweredOff" || adapter === "unauthorized" || adapter === "unsupported";

  async function search() {
    setSearched(true);
    const result = await window.dotto.printer.startScan();
    if (!result.ok)
      toast.error("Couldn't search for printers", { description: result.error.message });
  }

  async function connect(id: string) {
    const result = await window.dotto.printer.connect(id);
    if (!result.ok && result.error.code !== "disconnected") {
      toast.error("Couldn't connect", { description: result.error.message });
    }
  }

  async function disconnect(thenSearch: boolean) {
    await window.dotto.printer.disconnect();
    if (thenSearch) await search();
  }

  let title: string;
  let status: string;
  let tone: Tone = "off";
  if (adapter === "poweredOff") {
    title = "Bluetooth is off";
    status = "Turn it on to find your printer";
  } else if (adapter === "unauthorized") {
    title = "Bluetooth not allowed";
    status = "Allow Dotto in Privacy & Security";
  } else if (adapter === "unsupported") {
    title = "No Bluetooth";
    status = "This computer can't reach the printer";
  } else if (label && connection === "connected") {
    title = label.name;
    status = job ? "Printing" : "Ready";
    tone = job ? "busy" : "ready";
  } else if (label && connection !== "disconnected") {
    title = label.name;
    status = connection === "connecting" ? "Connecting…" : "Reconnecting…";
    tone = "busy";
  } else {
    title = "No printer";
    status = scanning ? "Looking nearby…" : "Switch it on, then find it";
  }

  const showNearby = connection === "disconnected" && !bluetoothBlocked && (scanning || searched);

  return (
    <div className="rounded-xl border border-hairline bg-white/60 p-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] dark:bg-white/4.5">
      <div className="flex items-center gap-3">
        <img
          src={mark}
          alt=""
          draggable={false}
          className={cn(
            "size-9 shrink-0 rounded-full transition-[filter,opacity] duration-500",
            tone === "off" && "opacity-55 grayscale",
          )}
        />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-1.5 truncate font-medium">
            {title}
            {label?.tag && connection !== "disconnected" && (
              <span className="font-mono text-[11px] font-normal text-muted-foreground">
                {label.tag}
              </span>
            )}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <StatusDot tone={tone} />
            <span className="truncate">{status}</span>
          </p>
        </div>
        {connection === "connected" && (
          <div className="flex items-center gap-0.5">
            <Battery level={printer?.info?.battery} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-xs" variant="ghost" aria-label="Printer options">
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem disabled={job !== null} onSelect={() => void printTestPage()}>
                  Print test page
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void disconnect(true)}>
                  Use another printer
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void disconnect(false)}>
                  Disconnect
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
        {connection === "reconnecting" && (
          <Button size="xs" variant="ghost" onClick={() => void disconnect(false)}>
            Cancel
          </Button>
        )}
      </div>

      {connection === "disconnected" && !bluetoothBlocked && !showNearby && (
        <Button
          size="sm"
          variant="ghost"
          className="mt-3 w-full bg-black/5 hover:bg-black/8 dark:bg-white/8 dark:hover:bg-white/12"
          onClick={() => void search()}
        >
          Find printer
        </Button>
      )}

      {showNearby && (
        <Nearby printers={discovered} scanning={scanning} onConnect={connect} onSearch={search} />
      )}
    </div>
  );
};

const Nearby = ({
  printers,
  scanning,
  onConnect,
  onSearch,
}: {
  printers: DiscoveredPrinter[];
  scanning: boolean;
  onConnect: (id: string) => void;
  onSearch: () => void;
}) => {
  return (
    <div className="mt-3 border-t border-hairline pt-2">
      <div className="flex h-6 items-center justify-between px-1 text-[11px] font-medium text-muted-foreground">
        <span>Nearby</span>
        {scanning ? (
          <Spinner className="size-3" />
        ) : (
          <button
            type="button"
            onClick={onSearch}
            className="rounded-sm text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
          >
            Search again
          </button>
        )}
      </div>
      {printers.length === 0 ? (
        <p className="px-1 py-1.5 text-xs text-muted-foreground">
          {scanning ? "Looking for printers…" : "None found. Is the printer on and close by?"}
        </p>
      ) : (
        <ul className="-mx-1">
          {printers.map((p) => {
            const label = printerLabel(p.name);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onConnect(p.id)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors outline-none hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-ring/50 dark:hover:bg-white/6"
                >
                  <span className="flex-1 truncate">
                    {label.name}
                    {label.tag && (
                      <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                        {label.tag}
                      </span>
                    )}
                  </span>
                  <Signal rssi={p.rssi} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

const StatusDot = ({ tone }: { tone: Tone }) => {
  return (
    <span
      aria-hidden
      className={cn(
        "size-1.5 shrink-0 rounded-full",
        tone === "off" && "bg-muted-foreground/40",
        tone === "ready" && "bg-primary",
        tone === "busy" && "animate-[led-breathe_1.4s_ease-in-out_infinite] bg-primary",
      )}
    />
  );
};

const Battery = ({ level }: { level?: number }) => {
  if (level === undefined) return null;
  const Icon =
    level <= 10
      ? BatteryWarning
      : level <= 30
        ? BatteryLow
        : level <= 70
          ? BatteryMedium
          : BatteryFull;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "flex items-center gap-1 px-1 text-[11px] text-muted-foreground tabular-nums",
            level <= 10 && "text-destructive",
          )}
        >
          <Icon className="size-4" strokeWidth={1.5} />
          {level}%
        </span>
      </TooltipTrigger>
      <TooltipContent>Battery, as reported by the printer</TooltipContent>
    </Tooltip>
  );
};

const Signal = ({ rssi }: { rssi: number }) => {
  const bars = rssi > -60 ? 3 : rssi > -75 ? 2 : 1;
  return (
    <span className="flex h-3 items-end gap-0.5" role="img" aria-label={`Signal ${bars} of 3`}>
      {[1, 2, 3].map((bar) => (
        <span
          key={bar}
          className={cn(
            "w-0.75 rounded-[1px]",
            bar <= bars ? "bg-foreground/60" : "bg-foreground/15",
          )}
          style={{ height: `${bar * 33}%` }}
        />
      ))}
    </span>
  );
};
