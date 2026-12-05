import assert from "node:assert/strict";
import { inflate } from "pako";
import { test } from "vitest";

import {
  BYTES_PER_ROW,
  buildJob,
  cleanPrinterName,
  isJobAccepted,
  isJobPrinted,
  LUT,
  parseDeviceInfo,
  parseFlow,
  parseStatus,
  toPackets,
} from "./protocol";

function hex(b: Uint8Array): string {
  return Buffer.from(b).toString("hex");
}

test("LUT is its own inverse and maps white/black as documented", () => {
  assert.equal(LUT.length, 256);
  for (let x = 0; x < 256; x++) assert.equal(LUT[LUT[x]], x);
  assert.equal(LUT[0x00], 0xc2);
  assert.equal(LUT[0xff], 0xb8);
});

// Protocol doc §7 test vector: 576 × 8, all white except the left half of row 0. Best, feed 200.
test("buildJob matches the protocol test vector byte for byte", () => {
  const bits = new Uint8Array(BYTES_PER_ROW * 8);
  bits.fill(0xff, 0, 36);
  const job = buildJob(bits, 8, 2, 200);

  assert.equal(hex(job[0]), "10ff400000");
  assert.equal(hex(job[1]), "10ff100002");
  assert.equal(hex(job[2]), "10fff102");

  const blocks = job.slice(3);
  assert.deepEqual(
    blocks.map((b) => b.length),
    [512, 512, 49],
  );
  const body = Buffer.concat(blocks);
  assert.equal(body.length, 1073);
  assert.ok(body.subarray(0, 1024).every((b) => b === 0));
  assert.equal(
    body.subarray(1024).toString("hex"),
    "10fff1021f8001101f11511f10004800080000001" +
      "2" +
      "28cfdbb1833038340a46010e0000f7b4b328" +
      "1b4ac81f115010fff145",
  );
});

test("compressed payload inflates to the LUT-mapped rows", () => {
  const bits = new Uint8Array(BYTES_PER_ROW * 3);
  bits.fill(0xaa);
  const body = Buffer.concat(buildJob(bits, 3, 0).slice(3));
  const len = body.readUInt32BE(1024 + 4 + 4 + 3 + 6);
  const z = body.subarray(1024 + 21, 1024 + 21 + len);
  assert.equal(z[0], 0x28, "zlib header must say 1 KB window");
  assert.ok(Buffer.from(inflate(z)).every((b) => b === LUT[0xaa]));
});

test("feed longer than 255 dots repeats ESC J", () => {
  const body = Buffer.concat(buildJob(new Uint8Array(BYTES_PER_ROW), 1, 1, 300).slice(3));
  assert.ok(body.toString("hex").includes("1b4aff1b4a2d1f1150"));
});

test("rejects a bitmap of the wrong size", () => {
  assert.throws(() => buildJob(new Uint8Array(10), 1, 2));
});

test("toPackets splits a 512-byte block like SharpFox (5 × 100 + 12)", () => {
  assert.deepEqual(
    toPackets(new Uint8Array(512), 100).map((p) => p.length),
    [100, 100, 100, 100, 100, 12],
  );
});

test("parseFlow reads credits and packet size", () => {
  assert.deepEqual(parseFlow([0x01, 0x04]), [{ credits: 4 }]);
  assert.deepEqual(parseFlow([0x02, 0x64, 0x00]), [{ packetSize: 100 }]);
  assert.deepEqual(parseFlow([0x01, 0x01, 0x02, 0x64, 0x00]), [
    { credits: 1 },
    { packetSize: 100 },
  ]);
  assert.deepEqual(parseFlow([0x7f]), []);
});

test("parseDeviceInfo", () => {
  assert.deepEqual(
    parseDeviceInfo("F2_Pro_0B8B|55:55:09:01:0B:8B|5E:55:09:01:0B:8B|2.0.2|C23AG25521231|36"),
    {
      name: "F2_Pro_0B8B",
      mac: "55:55:09:01:0B:8B",
      firmware: "2.0.2",
      serial: "C23AG25521231",
      battery: 36,
    },
  );
  assert.equal(parseDeviceInfo("garbage"), null);
});

test("job replies: OK = accepted, AA = printed, 00/01 = status", () => {
  assert.ok(isJobAccepted([0x4f, 0x4b]));
  assert.ok(!isJobAccepted([0xaa]));
  assert.ok(isJobPrinted([0xaa]));
  assert.ok(!isJobPrinted([0x4f, 0x4b]));
  assert.ok(!isJobPrinted([0xaa, 0x00]));
  assert.equal(parseStatus([0x00]), "ready");
  assert.equal(parseStatus([0x01]), "busy");
  assert.equal(parseStatus([0xaa]), null);
});

test("cleanPrinterName drops the padding Windows leaves after the name", () => {
  assert.equal(cleanPrinterName("F2 Pro 0B8B BLE"), "F2 Pro 0B8B BLE");
  assert.equal(cleanPrinterName("F2 Pro 0B8B BLE\u0000\u0000\u00ff\u0012"), "F2 Pro 0B8B BLE");
  assert.equal(cleanPrinterName("F2 Pro 0B8B BLE\u0001x"), "F2 Pro 0B8B BLE");
  assert.equal(cleanPrinterName(""), "");
});
