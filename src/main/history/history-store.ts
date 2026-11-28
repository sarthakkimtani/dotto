import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { deflate, inflate } from "node:zlib";

import { type HistoryEntry, MAX_HISTORY, type NewHistoryEntry } from "@shared/history";
import { BYTES_PER_ROW } from "@shared/protocol";

const compress = promisify(deflate);
const decompress = promisify(inflate);
const ID = /^[0-9a-f-]{36}$/;

interface Stored extends HistoryEntry {
  /** Of the printed bits, so printing the same thing again moves it up instead of duplicating. */
  hash: string;
}

/** An index file plus one compressed bitmap per print. Operations run one at a time. */
export class HistoryStore {
  private entries: Stored[] | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly dir: string) {}

  list(): Promise<HistoryEntry[]> {
    return this.run(async () => (await this.load()).map(toEntry));
  }

  bits(id: string): Promise<Uint8Array | null> {
    return this.run(async () => {
      const entry = (await this.load()).find((e) => e.id === id);
      if (!entry) return null;
      try {
        const bits = new Uint8Array(await decompress(await readFile(this.bitsFile(id))));
        return bits.length === entry.rows * BYTES_PER_ROW ? bits : null;
      } catch {
        return null;
      }
    });
  }

  add(print: NewHistoryEntry, now = Date.now()): Promise<HistoryEntry> {
    return this.run(async () => {
      const entries = await this.load();
      const hash = createHash("sha256").update(print.bits).digest("hex");
      const index = entries.findIndex((e) => e.hash === hash && e.rows === print.rows);
      let entry: Stored;
      if (index >= 0) {
        [entry] = entries.splice(index, 1);
        entry.printedAt = now;
        entry.title = print.title;
        entry.text = print.text;
      } else {
        entry = { id: randomUUID(), printedAt: now, title: print.title, rows: print.rows, hash };
        if (print.text) entry.text = print.text;
        await mkdir(this.dir, { recursive: true });
        await writeFile(this.bitsFile(entry.id), await compress(print.bits));
      }
      entries.unshift(entry);
      const dropped = entries.splice(MAX_HISTORY);
      await this.save(entries);
      await Promise.all(dropped.map((e) => rm(this.bitsFile(e.id), { force: true })));
      return toEntry(entry);
    });
  }

  remove(id: string): Promise<void> {
    return this.run(async () => {
      const entries = await this.load();
      const index = entries.findIndex((e) => e.id === id);
      if (index < 0) return;
      entries.splice(index, 1);
      await this.save(entries);
      await rm(this.bitsFile(id), { force: true });
    });
  }

  clear(): Promise<void> {
    return this.run(async () => {
      this.entries = [];
      await rm(this.dir, { recursive: true, force: true });
    });
  }

  private run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.then(ignore, ignore);
    return result;
  }

  private async load(): Promise<Stored[]> {
    if (this.entries) return this.entries;
    try {
      const saved: Stored[] = JSON.parse(await readFile(this.indexFile(), "utf8"));
      this.entries = Array.isArray(saved) ? saved.filter((e) => ID.test(e?.id)) : [];
    } catch {
      this.entries = [];
    }
    return this.entries;
  }

  private async save(entries: Stored[]): Promise<void> {
    this.entries = entries;
    await mkdir(this.dir, { recursive: true });
    const temp = `${this.indexFile()}.tmp`;
    await writeFile(temp, JSON.stringify(entries));
    await rename(temp, this.indexFile());
  }

  private indexFile(): string {
    return join(this.dir, "index.json");
  }

  private bitsFile(id: string): string {
    return join(this.dir, `${id}.bin`);
  }
}

function toEntry({ hash: _, ...entry }: Stored): HistoryEntry {
  return entry;
}

function ignore(): void {}
