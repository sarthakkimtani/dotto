import assert from "node:assert/strict";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "vitest";

import { MAX_HISTORY } from "@shared/history";
import { BYTES_PER_ROW } from "@shared/protocol";

import { HistoryStore } from "./history-store";

let dir: string;

beforeEach(async () => {
  dir = join(await mkdtemp(join(tmpdir(), "dotto-history-")), "history");
});

afterEach(async () => {
  await rm(join(dir, ".."), { recursive: true, force: true });
});

function print(fill: number, rows = 2): { title: string; bits: Uint8Array; rows: number } {
  return { title: `print ${fill}`, bits: new Uint8Array(rows * BYTES_PER_ROW).fill(fill), rows };
}

test("stores prints newest first and returns their bits", async () => {
  const store = new HistoryStore(dir);
  const a = await store.add(print(1), 1);
  const b = await store.add(print(2), 2);

  assert.deepEqual(
    (await store.list()).map((e) => e.id),
    [b.id, a.id],
  );
  assert.deepEqual(await store.bits(a.id), print(1).bits);

  const reopened = new HistoryStore(dir);
  assert.equal((await reopened.list()).length, 2);
  assert.deepEqual(await reopened.bits(b.id), print(2).bits);
});

test("printing the same bits again moves the entry up instead of duplicating it", async () => {
  const store = new HistoryStore(dir);
  const first = await store.add(print(1), 1);
  await store.add(print(2), 2);
  const again = await store.add({ ...print(1), title: "renamed" }, 3);

  const entries = await store.list();
  assert.equal(entries.length, 2);
  assert.equal(again.id, first.id);
  assert.equal(entries[0].id, first.id);
  assert.equal(entries[0].title, "renamed");
  assert.equal(entries[0].printedAt, 3);
});

test("keeps only the newest prints and deletes the rest from disk", async () => {
  const store = new HistoryStore(dir);
  await Promise.all(Array.from({ length: MAX_HISTORY + 3 }, (_, i) => store.add(print(i), i)));

  const entries = await store.list();
  assert.equal(entries.length, MAX_HISTORY);
  assert.equal(entries[0].title, `print ${MAX_HISTORY + 2}`);
  const files = (await readdir(dir)).filter((f) => f.endsWith(".bin"));
  assert.equal(files.length, MAX_HISTORY);
});

test("remove and clear", async () => {
  const store = new HistoryStore(dir);
  const a = await store.add(print(1));
  await store.add(print(2));

  await store.remove(a.id);
  assert.equal((await store.list()).length, 1);
  assert.equal(await store.bits(a.id), null);

  await store.clear();
  assert.deepEqual(await store.list(), []);
  assert.deepEqual(await new HistoryStore(dir).list(), []);
});

test("a damaged index starts empty, and unknown ids never reach the file system", async () => {
  const store = new HistoryStore(dir);
  await store.add(print(1));
  await writeFile(join(dir, "index.json"), "{not json");

  assert.deepEqual(await new HistoryStore(dir).list(), []);
  assert.equal(await store.bits("../index"), null);
});
