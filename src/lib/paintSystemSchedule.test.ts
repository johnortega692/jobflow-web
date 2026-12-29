import assert from "node:assert/strict";
import test from "node:test";
import { buildPaintSystemSchedule, paintScheduleFromSnapshot } from "./paintSystemSchedule.ts";
import type { PaintItem, SdsSection } from "../types/tradeDocuments.ts";

function item(partial: Partial<PaintItem> & Pick<PaintItem, "label" | "product">): PaintItem {
  return {
    floor: "",
    manufacturer: "",
    color: "",
    sheen: "",
    previous_color: "",
    primer_override_id: "none",
    ...partial,
  };
}

function section(
  partial: Partial<SdsSection> & Pick<SdsSection, "id" | "product">,
  files: { pds?: boolean; sds?: boolean } = {},
): SdsSection {
  return {
    category: "Paint",
    spec_section: "09 91 00",
    manufacturer: "",
    finish_type: "",
    system_material: "",
    color: "",
    size: "",
    intended_use: "",
    attachments: {
      product_data: files.pds ? [{ path: `${partial.id}-pds.pdf`, filename: "pds.pdf" }] : [],
      sds: files.sds ? [{ path: `${partial.id}-sds.pdf`, filename: "sds.pdf" }] : [],
    },
    ...partial,
  };
}

test("a packet product with the sheen cleared still checks TDS and SDS on the finish schedule", () => {
  const schedule = buildPaintSystemSchedule(
    [item({ label: "P-3", product: "Solid Metal", manufacturer: "WolfGordon", sheen: "Satin", color: "Solid Metal Silver" })],
    [],
    [
      section(
        { id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "", color: "P-3 Solid Metal Silver" },
        { pds: true, sds: true },
      ),
    ],
    "09 91 00",
  );
  const row = schedule?.products.find((product) => product.product.startsWith("Solid Metal"));
  assert.equal(row?.tds, true);
  assert.equal(row?.sds, true);
});

test("a No sheen packet product still checks TDS and SDS when the paint line has a sheen", () => {
  const schedule = buildPaintSystemSchedule(
    [item({ label: "P-3", product: "Solid Metal", manufacturer: "WolfGordon", sheen: "Satin" })],
    [],
    [
      section(
        { id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "No sheen" },
        { pds: true, sds: true },
      ),
    ],
    "09 91 00",
  );
  const row = schedule?.products.find((product) => product.product.startsWith("Solid Metal"));
  assert.equal(row?.tds, true);
  assert.equal(row?.sds, true);
});

test("sheen-specific packet sections still check only their own finish", () => {
  const schedule = buildPaintSystemSchedule(
    [
      item({ label: "P-1", product: "Promar 200", manufacturer: "SW", sheen: "Eggshell" }),
      item({ label: "P-1A", product: "Promar 200", manufacturer: "SW", sheen: "Semi-Gloss" }),
    ],
    [],
    [
      section({ id: "egg", product: "Promar 200", manufacturer: "SW", finish_type: "Eggshell" }, { pds: true, sds: true }),
      section({ id: "semi", product: "Promar 200", manufacturer: "SW", finish_type: "Semi-Gloss" }, { pds: false, sds: false }),
      section({ id: "blank", product: "Promar 200", manufacturer: "SW", finish_type: "" }, { pds: true, sds: true }),
    ],
    "09 91 00",
  );
  const eggshell = schedule?.products.find((product) => product.product === "Promar 200 · Eggshell");
  const semi = schedule?.products.find((product) => product.product === "Promar 200 · Semi-Gloss");
  assert.equal(eggshell?.tds, true);
  assert.equal(eggshell?.sds, true);
  assert.equal(semi?.tds, false);
  assert.equal(semi?.sds, false);
});

test("a saved schedule rechecks packet files instead of keeping the old unchecked boxes", () => {
  const sections = [
    section(
      { id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "" },
      { pds: true, sds: true },
    ),
  ];
  const schedule = paintScheduleFromSnapshot(
    {
      spec_section: "09 91 00",
      rows: [
        {
          labels: ["P-3"],
          finish: "Solid Metal",
          manufacturer: "WolfGordon",
          sheen: "Satin",
          primer_id: null,
          primer_name: "",
          self_priming: true,
        },
      ],
      section_order: ["solid"],
      products: [
        {
          product: "Solid Metal · Satin",
          use: "Finish",
          tds: false,
          sds: false,
          voc: "",
          manufacturer: "WolfGordon",
        },
      ],
      marks: [],
    },
    sections,
  );
  assert.equal(schedule.products[0]?.tds, true);
  assert.equal(schedule.products[0]?.sds, true);
});
