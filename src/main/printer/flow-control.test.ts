import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vitest";

import { shortUuid } from "./ble";
import { PrinterError } from "./errors";
import { CreditGate } from "./flow-control";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test("acquire waits for credits and takes one each", async () => {
  const gate = new CreditGate();
  let taken = 0;
  const a = gate.acquire(1000).then(() => taken++);
  const b = gate.acquire(1000).then(() => taken++);
  await Promise.resolve();
  assert.equal(taken, 0);

  gate.handle([0x01, 0x01]);
  await a;
  assert.equal(taken, 1);

  gate.handle([0x01, 0x03]);
  await b;
  assert.equal(taken, 2);
  assert.equal(gate.credits, 2);
});

test("waiters are served in order", async () => {
  const gate = new CreditGate();
  const order: number[] = [];
  const all = [1, 2, 3].map((n) => gate.acquire(1000).then(() => order.push(n)));
  gate.handle([0x01, 0x03]);
  await Promise.all(all);
  assert.deepEqual(order, [1, 2, 3]);
});

test("packet size follows the printer's announcement", () => {
  const gate = new CreditGate();
  assert.equal(gate.packetSize, 100);
  gate.handle([0x02, 0xf0, 0x00, 0x01, 0x02]);
  assert.equal(gate.packetSize, 240);
  assert.equal(gate.credits, 2);
});

test("acquire times out with a timeout error and leaves the queue clean", async () => {
  const gate = new CreditGate();
  const pending = gate.acquire(500);
  vi.advanceTimersByTime(500);
  await assert.rejects(pending, (e: PrinterError) => e.code === "timeout");

  // A later grant goes to a new waiter, not the timed-out one.
  gate.handle([0x01, 0x01]);
  await gate.acquire(500);
  assert.equal(gate.credits, 0);
});

test("whenGranted resolves on the first grant and times out without one", async () => {
  const gate = new CreditGate();
  const ready = gate.whenGranted(1000);
  gate.handle([0x02, 0x64, 0x00]); // packet size alone is not a grant
  gate.handle([0x01, 0x04]);
  await ready;
  await gate.whenGranted(1000); // already granted

  const silent = new CreditGate().whenGranted(200);
  vi.advanceTimersByTime(200);
  await assert.rejects(silent, (e: PrinterError) => e.code === "timeout");
});

test("fail rejects pending and future waits", async () => {
  const gate = new CreditGate();
  const pending = gate.acquire(1000);
  const ready = gate.whenGranted(1000);
  const error = new PrinterError("disconnected", "gone");
  gate.fail(error);
  await assert.rejects(pending, error);
  await assert.rejects(ready, error);
  await assert.rejects(gate.acquire(1000), error);
});

test("shortUuid normalises Bluetooth base UUIDs", () => {
  assert.equal(shortUuid("0000FF01-0000-1000-8000-00805F9B34FB"), "ff01");
  assert.equal(shortUuid("ff01"), "ff01");
  assert.equal(
    shortUuid("bef8d6c9-9c21-4c9e-b632-bd58c1009f9f"),
    "bef8d6c99c214c9eb632bd58c1009f9f",
  );
});
