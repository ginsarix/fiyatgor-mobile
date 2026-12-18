import assert from "node:assert/strict";
import { test } from "node:test";
import { parseBarcodeTypes } from "./barcode-types.ts";

test("drops types this app version doesn't know and keeps a fixed order", () => {
  assert.deepEqual(parseBarcodeTypes(["qr", "future-type", "ean-13"]), [
    "ean-13",
    "qr",
  ]);
});

test("returns null when there is nothing usable", () => {
  for (const bad of [[], ["future-type"], null, undefined, "qr", {}]) {
    assert.equal(parseBarcodeTypes(bad), null);
  }
});
