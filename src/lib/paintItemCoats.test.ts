import assert from "node:assert/strict";
import test from "node:test";
import { emptyPaintItem, normalizePaintSubmittal, type PaintItem } from "../types/tradeDocuments.ts";
import type { PaintProduct } from "./paintCatalog.ts";
import {
  applyPaintTopcoatChoice,
  effectivePaintTopcoat,
  paintItemCoatOrder,
  paintItemPrintedProduct,
  paintItemPrintedSheen,
  paintItemTopcoatPrintText,
  sheensForPaintItem,
  stampPaintItemTopcoat,
} from "./paintItemCoats.ts";
import { buildPaintSubmittalSections } from "./paintSubmittalPrint.ts";
import { buildPaintSystemSchedule, paintScheduleFromSnapshot } from "./paintSystemSchedule.ts";

const products: PaintProduct[] = [
  {
    id: "bonding",
    product: "Bonding Primer",
    manufacturer: "WolfGordon",
    is_primer: true,
    sheens: ["Primer"],
  },
  {
    id: "solid",
    product: "Solid Metal",
    manufacturer: "WolfGordon",
    paired_primer_id: "bonding",
    paired_topcoat_id: "ultra",
    sheens: ["No Sheen"],
  },
  {
    id: "ultra",
    product: "Ultra Clear",
    manufacturer: "WolfGordon",
    sheens: ["Satin", "Gloss"],
  },
  {
    id: "other",
    product: "Other Clear",
    manufacturer: "WolfGordon",
    sheens: ["Satin", "Gloss"],
  },
  {
    id: "promar",
    product: "Promar 200",
    manufacturer: "SW",
    sheens: ["Eggshell"],
  },
];

function item(partial: Partial<PaintItem> = {}): PaintItem {
  return {
    ...emptyPaintItem(),
    label: "P-3",
    product: "Solid Metal",
    manufacturer: "WolfGordon",
    color: "Silver",
    sheen: "Satin",
    primer_override_id: null,
    ...partial,
  };
}

test("Solid Metal with a blank top coat follows Ultra Clear in popup, PDF, and packet", () => {
  const row = item();
  const effect = effectivePaintTopcoat(row, products);
  assert.equal(effect.product, "Ultra Clear");
  assert.equal(effect.fromCatalog, true);
  assert.equal(effect.type, "clear");
  assert.deepEqual(
    paintItemCoatOrder(row, products).map((step) => `${step.title}:${step.product}:${step.sheen}`),
    ["Primer:Bonding Primer:", "Finish:Solid Metal:No Sheen", "Clear top coat:Ultra Clear:Satin"],
  );
  const pdf = buildPaintSubmittalSections(
    {
      items: [row],
      submittal_type: "new",
    } as never,
    [],
    products,
  );
  assert.equal(pdf[0]?.rows[0]?.[3], "Solid Metal");
  assert.equal(pdf[0]?.rows[0]?.[4], "Satin");
  assert.equal(paintItemTopcoatPrintText(row, products), "Ultra Clear (Satin)");
  const packet = buildPaintSystemSchedule([row], products, [], "09 91 00");
  assert.deepEqual(
    packet?.products.map((product) => product.product),
    ["Bonding Primer", "Solid Metal · No Sheen", "Ultra Clear · Satin"],
  );
  assert.equal(packet?.systems[0]?.sheen, "Satin");
});

test("Solid Metal with none has no top coat in popup, PDF, or packet", () => {
  const row = item({ topcoat_product: "none", sheen: "No Sheen" });
  assert.equal(effectivePaintTopcoat(row, products).product, "");
  assert.equal(paintItemPrintedProduct(row, products), "Solid Metal");
  const pdf = buildPaintSubmittalSections({ items: [row], submittal_type: "new" } as never, [], products);
  assert.equal(pdf[0]?.rows[0]?.[3], "Solid Metal");
  const packet = buildPaintSystemSchedule([row], products, [], "09 91 00");
  assert.equal(packet?.products.some((product) => product.product.startsWith("Ultra Clear")), false);
});

test("Solid Metal with a different top coat prints only that coat", () => {
  const row = item({
    topcoat_product: "Other Clear",
    topcoat_type: "clear",
    topcoat_sheen: "Gloss",
    sheen: "No Sheen",
  });
  const printed = paintItemPrintedProduct(row, products);
  assert.equal(printed, "Solid Metal");
  assert.equal(paintItemPrintedSheen(row, products), "Gloss");
  assert.equal(paintItemTopcoatPrintText(row, products), "Other Clear (Gloss)");
  const packet = buildPaintSystemSchedule([row], products, [], "09 91 00");
  assert.equal(packet?.products.some((product) => product.product.startsWith("Other Clear")), true);
  assert.equal(packet?.products.some((product) => product.product.startsWith("Ultra Clear")), false);
});

test("a product with no pair and a blank top coat stays unchanged", () => {
  const row = item({
    product: "Promar 200",
    manufacturer: "SW",
    sheen: "Eggshell",
    primer_override_id: "none",
  });
  assert.equal(paintItemPrintedProduct(row, products), "Promar 200");
  assert.equal(paintItemPrintedSheen(row, products), "Eggshell");
  assert.deepEqual(
    paintItemCoatOrder(row, products).map((step) => step.title),
    ["Finish"],
  );
});

test("issued stored-only print ignores a later catalog pair", () => {
  const issued = stampPaintItemTopcoat(item(), products);
  const laterCatalog = products.map((product) =>
    product.id === "solid" ? { ...product, paired_topcoat_id: "other" } : product,
  );
  const printed = paintItemPrintedProduct(issued, laterCatalog, { storedOnly: true });
  assert.equal(printed, "Solid Metal");
  assert.equal(paintItemPrintedSheen(issued, laterCatalog, { storedOnly: true }), "Satin");
  assert.equal(paintItemTopcoatPrintText(issued, laterCatalog, { storedOnly: true }), "Ultra Clear (Satin)");
  const packet = buildPaintSystemSchedule([issued], laterCatalog, [], "09 91 00");
  assert.equal(packet?.products.some((product) => product.product.startsWith("Ultra Clear")), true);
  assert.equal(packet?.products.some((product) => product.product.startsWith("Other Clear")), false);
  const snapshot = paintScheduleFromSnapshot(
    {
      spec_section: "09 91 00",
      rows: [],
      section_order: [],
      products: [{ product: "Solid Metal · No Sheen", use: "Finish", tds: false, sds: false, voc: "", manufacturer: "WolfGordon" }],
      marks: [],
    },
    [],
    laterCatalog,
  );
  assert.deepEqual(
    snapshot.products.map((product) => product.product),
    ["Solid Metal · No Sheen"],
  );
});

test("re-downloaded issued blank items keep the previous schedule PDF product cell", () => {
  const issued = item();
  assert.equal(paintItemPrintedProduct(issued, products, { storedOnly: true }), "Solid Metal");
  const packet = buildPaintSystemSchedule([issued], products, [], "09 91 00");
  assert.equal(packet?.products.some((product) => product.product.startsWith("Ultra Clear")), true);
});

test("sheens move through catalog, override, none, and back to catalog", () => {
  const start = item({ sheen: "Satin" });
  assert.deepEqual(sheensForPaintItem(start, products, ["Satin", "Gloss", "No Sheen"]), ["TBD", "Satin", "Gloss"]);
  const overridden = { ...start, ...applyPaintTopcoatChoice(start, products, { name: "Other Clear" }) };
  assert.equal(overridden.topcoat_product, "Other Clear");
  assert.equal(overridden.topcoat_sheen, "Satin");
  assert.equal(overridden.sheen, "No Sheen");
  assert.deepEqual(sheensForPaintItem(overridden, products, ["Satin", "Gloss", "No Sheen"]), ["No Sheen"]);
  const none = { ...overridden, ...applyPaintTopcoatChoice(overridden, products, "none") };
  assert.equal(none.topcoat_product, "none");
  assert.equal(none.sheen, "No Sheen");
  assert.equal(none.topcoat_sheen, "Satin");
  const back = { ...none, ...applyPaintTopcoatChoice(none, products, "catalog") };
  assert.equal(back.topcoat_product, "");
  assert.equal(back.sheen, "Satin");
  const unmatched = {
    ...start,
    ...applyPaintTopcoatChoice(start, products, { name: "Promar 200" }),
  };
  assert.equal(unmatched.topcoat_sheen, "");
  assert.equal(unmatched.sheen, "No Sheen");
});

test("normalize keeps none and never needs the raw word on a blank row", () => {
  const loaded = normalizePaintSubmittal({
    items: [
      { ...emptyPaintItem(), product: "Solid Metal", topcoat_product: "none", topcoat_type: "tinted", topcoat_sheen: "Gloss" },
      { ...emptyPaintItem(), product: "Solid Metal" },
    ],
  });
  assert.equal(loaded.items[0]?.topcoat_product, "none");
  assert.equal(loaded.items[0]?.topcoat_type, "");
  assert.equal(loaded.items[0]?.topcoat_sheen, "");
  assert.equal(loaded.items[1]?.topcoat_product, "");
});

test("tinted top coat prints the top coat product and final sheen", () => {
  const row = item({
    topcoat_product: "Ultra Clear",
    topcoat_type: "tinted",
    topcoat_sheen: "Gloss",
    sheen: "No Sheen",
  });
  assert.equal(paintItemPrintedProduct(row, products), "Ultra Clear");
  assert.equal(paintItemPrintedSheen(row, products), "Gloss");
  assert.equal(paintItemTopcoatPrintText(row, products), "Ultra Clear (Gloss, tinted)");
  const pdf = buildPaintSubmittalSections({ items: [row], submittal_type: "new" } as never, [], products);
  assert.equal(pdf[0]?.rows[0]?.[3], "Ultra Clear");
  assert.equal(pdf[0]?.rows[0]?.[4], "Gloss");
});

test("issuing stamps the catalog coat or none", () => {
  const stamped = stampPaintItemTopcoat(item(), products);
  assert.equal(stamped.topcoat_product, "Ultra Clear");
  assert.equal(stamped.topcoat_type, "clear");
  assert.equal(stamped.topcoat_sheen, "Satin");
  assert.equal(stamped.sheen, "No Sheen");
  const none = stampPaintItemTopcoat(item({ product: "Promar 200", manufacturer: "SW", sheen: "Eggshell" }), products);
  assert.equal(none.topcoat_product, "none");
});
