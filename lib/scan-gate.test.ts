import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { createScanGate } from "./scan-gate.ts";

beforeEach(() => {
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
});

afterEach(() => {
  mock.timers.reset();
});

test("a regular barcode takes over from a QR lookup that is still running", () => {
  const gate = createScanGate(1200);
  const qrScan = gate.start("Q", { isQr: true });
  const barcodeScan = gate.start("E", { isQr: false });

  assert.ok(qrScan && barcodeScan);
  assert.equal(gate.isCurrent(qrScan), false);
  assert.equal(gate.isCurrent(barcodeScan), true);
});

test("a regular barcode doesn't wait for the cooldown of a finished QR lookup", () => {
  const gate = createScanGate(1200);
  gate.finish(gate.start("Q", { isQr: true })!);

  assert.ok(gate.start("E", { isQr: false }));
});

test("nothing interrupts a regular barcode's lookup", () => {
  const gate = createScanGate(1200);
  gate.start("E", { isQr: false });

  assert.equal(gate.start("Q", { isQr: true }), null);
  assert.equal(gate.start("E2", { isQr: false }), null);
});

test("accepts the next scan once the cooldown after a lookup is over", () => {
  const gate = createScanGate(1200);
  gate.finish(gate.start("E", { isQr: false })!);

  mock.timers.tick(1199);
  assert.equal(gate.start("E2", { isQr: false }), null);
  mock.timers.tick(1);
  assert.ok(gate.start("E2", { isQr: false }));
});

test("a late finish of the replaced QR lookup doesn't release the barcode's", () => {
  const gate = createScanGate(1200);
  const qrScan = gate.start("Q", { isQr: true })!;
  const barcodeScan = gate.start("E", { isQr: false })!;
  gate.finish(qrScan);
  mock.timers.tick(5000);

  assert.equal(gate.isCurrent(barcodeScan), true);
  assert.equal(gate.start("E2", { isQr: false }), null);
});
