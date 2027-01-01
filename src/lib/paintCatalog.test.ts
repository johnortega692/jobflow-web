import assert from "node:assert/strict";
import test from "node:test";
import { paintProductPairedPrimer, type PaintProduct } from "./paintCatalog.ts";

const primer: PaintProduct = {
  id: "pro-cryl",
  product: "Pro Cryl",
  manufacturer: "SW",
  is_primer: true,
};

const scuff: PaintProduct = {
  id: "scuff",
  product: "Scuff Tuff",
  manufacturer: "SW",
  paired_primer_id: "pro-cryl",
};

const emerald: PaintProduct = {
  id: "emerald",
  product: "Emerald",
  manufacturer: "SW",
  paired_primer_id: "pro-cryl",
};

test("a finish shows the Field Tools paired primer by catalog id", () => {
  const found = paintProductPairedPrimer(scuff, [primer, scuff, emerald]);
  assert.equal(found?.product, "Pro Cryl");
});

test("one primer can be paired to many finishes", () => {
  const products = [primer, scuff, emerald];
  assert.equal(paintProductPairedPrimer(scuff, products)?.id, "pro-cryl");
  assert.equal(paintProductPairedPrimer(emerald, products)?.id, "pro-cryl");
});

test("a finish with no paired primer has none", () => {
  assert.equal(paintProductPairedPrimer({ ...scuff, paired_primer_id: null }, [primer, scuff]), undefined);
  assert.equal(paintProductPairedPrimer({ ...scuff, paired_primer_id: "missing" }, [primer, scuff]), undefined);
});
