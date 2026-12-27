import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  EXTRACT_PAINT_PROMPT,
  EXTRACTED_PAINT_FIELDS,
  mergeExtractedPaintRows,
  normalizeExtractedPaintRow,
  parseExtractedPaintJson,
} from "../../server/extractPaintCore.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("local and production paint import use the same extractor module", () => {
  const local = fs.readFileSync(path.join(root, "server/extractPaintDev.ts"), "utf8");
  const production = fs.readFileSync(path.join(root, "api/extract-paint.ts"), "utf8");
  assert.match(local, /from "\.\/extractPaintCore"/);
  assert.match(production, /from "\.\.\/server\/extractPaintCore\.js"/);
  assert.doesNotMatch(production, /const PROMPT/);
  assert.doesNotMatch(production, /function normalizeRow/);
});

test("shared normalizer returns the same paint import fields", () => {
  const row = normalizeExtractedPaintRow({
    label: "P-15",
    manufacturer: "Benjamin Moore",
    color: "White",
    product: "Ultra Spec 500",
    sheen: "eggshell, semi-gloss, flat",
    surfaces: "walls, doors/frames",
    unclear: false,
  });
  assert.ok(row);
  assert.deepEqual(Object.keys(row), [...EXTRACTED_PAINT_FIELDS]);
  assert.equal(row.product, "");
  assert.equal(row.sheen, "eggshell, semi-gloss, flat");
  assert.match(EXTRACT_PAINT_PROMPT, /Do not extract or guess a product/);
  assert.match(EXTRACT_PAINT_PROMPT, /sheen:/);
});

test("product stays blank even when the schedule lists one", () => {
  const row = normalizeExtractedPaintRow({
    label: "P-15",
    manufacturer: "BM",
    color: "White",
    product: "Ultra Spec 500",
    sheen: "eggshell",
    surfaces: "walls",
  });
  assert.ok(row);
  assert.equal(row.product, "");
  assert.equal(row.sheen, "eggshell");
});

test("Not listed and Check are not kept as sheen values", () => {
  const row = normalizeExtractedPaintRow({
    label: "P-16",
    manufacturer: "BM",
    color: "Gray",
    product: "Not listed",
    sheen: "Check",
    surfaces: "walls",
  });
  assert.ok(row);
  assert.equal(row.product, "");
  assert.equal(row.sheen, "");
  assert.equal(row.unclear, true);
});

test("a reply that starts with a sentence still yields the paint rows", () => {
  const rows = parseExtractedPaintJson(
    'The image shows one item.\n[{"label":"P-15","manufacturer":"BM","color":"White","product":"Ultra Spec 500","sheen":"eggshell","surfaces":"walls","unclear":false}]',
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.label, "P-15");
  assert.equal(rows[0]?.product, "Ultra Spec 500");
});

test("a reply with no paint rows gives a readable error", () => {
  assert.throws(
    () => parseExtractedPaintJson("The image does not contain a paint schedule."),
    /did not return paint rows/,
  );
});

test("repeated labels stay one row with combined sheens", () => {
  const merged = mergeExtractedPaintRows([
    {
      label: "P-15",
      manufacturer: "BM",
      color: "White",
      product: "Ultra Spec 500",
      sheen: "eggshell",
      surfaces: "walls",
      unclear: false,
    },
    {
      label: "P-15",
      manufacturer: "BM",
      color: "White",
      product: "Ultra Spec 500",
      sheen: "semi-gloss",
      surfaces: "doors",
      unclear: false,
    },
  ]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0]?.sheen, "eggshell, semi-gloss");
  assert.equal(merged[0]?.surfaces, "walls, doors");
});
