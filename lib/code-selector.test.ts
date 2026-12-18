import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { createCodeSelector } from "./code-selector.ts";

type Code = { type: string; value?: string };

const qr: Code = { type: "qr", value: "Q" };
const ean: Code = { type: "ean-13", value: "E" };

let picked: (string | undefined)[];

const setup = (waitForBarcode = true) =>
  createCodeSelector<Code>({
    waitForBarcode,
    onSelect: (code) => picked.push(code.value),
  });

const tick = (ms: number) => mock.timers.tick(ms);

beforeEach(() => {
  picked = [];
  mock.timers.enable({ apis: ["setTimeout", "Date"] });
});

afterEach(() => {
  mock.timers.reset();
});

test("a barcode wins over a QR code in the same frame", () => {
  setup().handle([qr, ean]);
  tick(2000);
  assert.deepEqual(picked, ["E"]);
});

test("a barcode that shows up late cancels the waiting QR code", () => {
  const selector = setup();
  selector.handle([qr]);
  tick(200);
  selector.handle([ean]);
  tick(2000);
  assert.deepEqual(picked, ["E"]);
});

test("a QR code on its own is used once after the wait", () => {
  const selector = setup();
  selector.handle([qr]);
  tick(200);
  selector.handle([qr]);
  tick(99);
  assert.deepEqual(picked, []);
  tick(1);
  assert.deepEqual(picked, ["Q"]);
});

test("a QR code is used immediately when the firm reads nothing else", () => {
  setup(false).handle([qr]);
  assert.deepEqual(picked, ["Q"]);
});

test("a QR code left in view after a barcode was read is ignored", () => {
  const selector = setup();
  selector.handle([ean]);
  tick(1000);
  selector.handle([qr]);
  tick(400);
  assert.deepEqual(picked, ["E"]);
});

test("QR codes work again once the hold after a barcode is over", () => {
  const selector = setup();
  selector.handle([ean]);
  tick(1500);
  selector.handle([qr]);
  tick(300);
  assert.deepEqual(picked, ["E", "Q"]);
});

test("cancel drops a waiting QR code", () => {
  const selector = setup();
  selector.handle([qr]);
  selector.cancel();
  tick(2000);
  assert.deepEqual(picked, []);
});

test("codes without a value are skipped", () => {
  setup().handle([{ type: "ean-13" }, qr]);
  tick(300);
  assert.deepEqual(picked, ["Q"]);
});

test("a QR code that stays in view after a barcode was read is never used", () => {
  const selector = setup();
  selector.handle([ean]);
  for (let i = 0; i < 50; i++) {
    tick(100);
    selector.handle([qr]);
  }
  assert.deepEqual(picked, ["E"]);
});
