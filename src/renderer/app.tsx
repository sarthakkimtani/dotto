import type { PrinterResult } from "@shared/printer";
import { testPattern } from "@shared/test-pattern";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { usePrinter } from "@/printer/use-printer";

// Temporary panel for checking the printer bridge end to end; replaced by the real UI in step 3.
export function App() {
  const printer = usePrinter();
  const [message, setMessage] = useState("");

  async function run<T>(label: string, action: () => Promise<PrinterResult<T>>) {
    setMessage(`${label}…`);
    const result = await action();
    setMessage(
      result.ok
        ? `${label}: done`
        : `${label} failed (${result.error.code}): ${result.error.message}`,
    );
    return result;
  }

  async function printTest() {
    const started = Date.now();
    const result = await run("Print", () =>
      window.dotto.printer.print({ ...testPattern(), density: 2 }),
    );
    if (result.ok) {
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      setMessage(
        result.value.confirmed
          ? `Printed in ${seconds} s`
          : `Sent, but the printer didn't confirm (${seconds} s)`,
      );
    }
  }

  if (!printer) return null;
  const { adapter, scanning, discovered, connection, job } = printer;
  const info = printer.printer?.info;
  const connected = connection === "connected";

  return (
    <main className="flex h-screen flex-col gap-6 bg-background p-8 pt-14 text-foreground">
      <section className="flex flex-col gap-1 text-sm">
        <p>Bluetooth: {adapter}</p>
        <p>
          Printer: {connection}
          {printer.printer && ` · ${printer.printer.name}`}
          {info?.firmware && ` · firmware ${info.firmware}`}
          {info?.battery !== undefined && ` · battery ${info.battery}`}
        </p>
      </section>

      <section className="flex gap-2">
        {scanning ? (
          <Button variant="outline" onClick={() => run("Stop scan", window.dotto.printer.stopScan)}>
            Stop scan
          </Button>
        ) : (
          <Button variant="outline" onClick={() => run("Scan", window.dotto.printer.startScan)}>
            Scan
          </Button>
        )}
        <Button
          variant="outline"
          disabled={connection === "disconnected"}
          onClick={() => run("Disconnect", window.dotto.printer.disconnect)}
        >
          Disconnect
        </Button>
        <Button disabled={!connected || job !== null} onClick={printTest}>
          Print test pattern
        </Button>
      </section>

      {discovered.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm">
          {discovered.map((p) => (
            <li key={p.id} className="flex items-center gap-3">
              <span>
                {p.name} ({p.rssi} dBm)
              </span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => run("Connect", () => window.dotto.printer.connect(p.id))}
              >
                Connect
              </Button>
            </li>
          ))}
        </ul>
      )}

      {job && (
        <section className="flex max-w-sm flex-col gap-2 text-sm">
          <p>{job.phase === "sending" ? "Sending…" : "Printing…"}</p>
          <Progress value={(job.sentBytes / job.totalBytes) * 100} />
        </section>
      )}

      {message && <p className="text-sm text-muted-foreground">{message}</p>}
    </main>
  );
}
