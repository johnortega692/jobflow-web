import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import { fitImageOnLetter, imagesPdfFilename, imagesToPdfBytes, LETTER_HEIGHT, LETTER_WIDTH } from "./imagesToPdf.ts";

const PNG_1X1 = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  ),
);

test("a wide image stays inside the letter page and stays centered", () => {
  const box = fitImageOnLetter(2000, 500);
  assert.ok(box.width <= LETTER_WIDTH - 72);
  assert.ok(box.height <= LETTER_HEIGHT - 72);
  assert.equal(Math.round(box.x + box.width / 2), LETTER_WIDTH / 2);
  assert.equal(Math.round(box.y + box.height / 2), LETTER_HEIGHT / 2);
});

test("one image keeps its name and several images share one file", () => {
  assert.equal(imagesPdfFilename(["Site photo.JPG"]), "Site photo.pdf");
  assert.equal(imagesPdfFilename(["a.png", "b.png"]), "images.pdf");
});

test("each image becomes one letter page", async () => {
  const bytes = await imagesToPdfBytes([
    { bytes: PNG_1X1, kind: "png" },
    { bytes: PNG_1X1, kind: "png" },
  ]);
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 2);
  const page = doc.getPage(0);
  assert.equal(page.getWidth(), LETTER_WIDTH);
  assert.equal(page.getHeight(), LETTER_HEIGHT);
});
