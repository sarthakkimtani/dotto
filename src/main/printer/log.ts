import { createWriteStream, mkdirSync, statSync, type WriteStream } from "node:fs";
import { release } from "node:os";
import { dirname, join } from "node:path";
import { app } from "electron";

const MAX_BYTES = 1_000_000;
const startedAt = Date.now();
let stream: WriteStream | null = null;

export function printerLogPath(): string {
  return join(app.getPath("userData"), "logs", "printer.log");
}

function open(): WriteStream {
  const path = printerLogPath();
  mkdirSync(dirname(path), { recursive: true });
  let size = 0;
  try {
    size = statSync(path).size;
  } catch {}
  const opened = createWriteStream(path, { flags: size > MAX_BYTES ? "w" : "a" });
  opened.on("error", () => {});
  opened.write(
    `--- ${new Date().toISOString()} Dotto ${app.getVersion()} ${process.platform} ${release()} ${process.arch}\n`,
  );
  return opened;
}

/** Kept on this computer. Never log print contents or the printer's serial number. */
export function log(message: string): void {
  const line = `[printer +${Date.now() - startedAt}ms] ${message}`;
  if (process.env.DOTTO_PRINTER_DEBUG === "1") console.log(line);
  try {
    stream ??= open();
    stream.write(`${line}\n`);
  } catch {}
}
