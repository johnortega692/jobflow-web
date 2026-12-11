import assert from "node:assert/strict";
import test from "node:test";
import { awaNumberFromModelText, awaPdfFilename, normalizeAwaNumber } from "./awaNumber.ts";

test("keeps the printed AWA number and drops surrounding text", () => {
  assert.equal(normalizeAwaNumber("AWA #16592"), "16592");
  assert.equal(normalizeAwaNumber(16592), "16592");
  assert.equal(normalizeAwaNumber("273"), null);
  assert.equal(normalizeAwaNumber(null), null);
});

test("reads the AWA number from the model JSON", () => {
  assert.equal(awaNumberFromModelText('{"awaNumber":"16592"}'), "16592");
  assert.equal(awaNumberFromModelText("```json\n{\"awaNumber\":null}\n```"), null);
  assert.equal(awaNumberFromModelText("no number"), null);
});

test("names the PDF with the AWA number", () => {
  assert.equal(awaPdfFilename(["16592"], ["BAC CHARTER 1125.jpg"]), "16592.pdf");
  assert.equal(awaPdfFilename(["16592", "AWA 16592"], ["a.jpg", "b.jpg"]), "16592.pdf");
  assert.equal(awaPdfFilename(["16592", "17001"], ["a.jpg", "b.jpg"]), "16592-17001.pdf");
  assert.equal(awaPdfFilename([null, ""], ["Site photo.JPG"]), "Site photo.pdf");
});
