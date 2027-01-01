import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPaintSystemSchedule,
  finishOverPrimerNote,
  paintScheduleFromSnapshot,
  summarySectionsInApplicationOrder,
  topcoatOverFinishNote,
} from "./paintSystemSchedule.ts";
import type { PaintProduct } from "./paintCatalog.ts";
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

const wolfGordonCatalog: PaintProduct[] = [
  {
    id: "solid-metal",
    product: "Solid Metal",
    manufacturer: "WolfGordon",
    sheens: ["No Sheen"],
    paired_topcoat_id: "ultra-clear",
    voc: "150",
  },
  {
    id: "ultra-clear",
    product: "Ultra Clear",
    manufacturer: "WolfGordon",
    sheens: ["Flat", "Gloss", "Satin"],
    voc: "50",
  },
];

test("a color with a primer and top coat lists every coat on the packet product data", () => {
  const schedule = buildPaintSystemSchedule(
    [
      item({
        label: "P-3",
        product: "Solid Metal",
        manufacturer: "WolfGordon",
        sheen: "Satin",
        color: "Solid Metal Silver",
        primer_override_id: null,
      }),
    ],
    [
      ...wolfGordonCatalog.map((product) =>
        product.id === "solid-metal" ? { ...product, paired_primer_id: "bonding" } : product,
      ),
      {
        id: "bonding",
        product: "Bonding Primer",
        manufacturer: "WolfGordon",
        sheens: ["Primer"],
        is_primer: true,
        voc: "50",
      },
    ],
    [
      section({ id: "primer", product: "Bonding Primer", manufacturer: "WolfGordon", finish_type: "Primer" }, { pds: true, sds: true }),
      section({ id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "" }, { pds: true, sds: true }),
      section({ id: "clear", product: "Ultra Clear", manufacturer: "WolfGordon", finish_type: "Satin" }, { pds: true, sds: true }),
    ],
    "09 91 00",
  );
  assert.deepEqual(
    schedule?.products.map((product) => product.product),
    ["Bonding Primer", "Solid Metal · No Sheen", "Ultra Clear · Satin"],
  );
  assert.equal(schedule?.products[0]?.use, "Primer for Solid Metal");
  assert.equal(schedule?.products[2]?.use, "Top coat for Solid Metal");
});

test("a surface primer override lists that primer on the packet, not the catalog default", () => {
  const schedule = buildPaintSystemSchedule(
    [
      item({
        label: "P-3",
        product: "Solid Metal",
        manufacturer: "WolfGordon",
        sheen: "Satin",
        primer_override_id: "pro-cryl",
      }),
    ],
    [
      ...wolfGordonCatalog.map((product) =>
        product.id === "solid-metal" ? { ...product, paired_primer_id: "bonding" } : product,
      ),
      {
        id: "bonding",
        product: "Bonding Primer",
        manufacturer: "WolfGordon",
        sheens: ["Primer"],
        is_primer: true,
      },
      {
        id: "pro-cryl",
        product: "Pro Cryl",
        manufacturer: "SW",
        sheens: ["Primer"],
        is_primer: true,
      },
    ],
    [
      section({ id: "override", product: "Pro Cryl", manufacturer: "SW", finish_type: "Primer" }, { pds: true, sds: true }),
      section({ id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "" }, { pds: true, sds: true }),
      section({ id: "clear", product: "Ultra Clear", manufacturer: "WolfGordon", finish_type: "Satin" }, { pds: true, sds: true }),
    ],
    "09 91 00",
  );
  assert.deepEqual(
    schedule?.products.map((product) => product.product),
    ["Pro Cryl", "Solid Metal · No Sheen", "Ultra Clear · Satin"],
  );
  assert.equal(schedule?.products[0]?.use, "Primer for Solid Metal");
  assert.equal(schedule?.systems[0]?.primerName, "Pro Cryl");
});

test("a color with a top coat lists that clear on the packet product data", () => {
  const schedule = buildPaintSystemSchedule(
    [item({ label: "P-3", product: "Solid Metal", manufacturer: "WolfGordon", sheen: "Satin", color: "Solid Metal Silver" })],
    wolfGordonCatalog,
    [
      section({ id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "" }, { pds: true, sds: true }),
      section({ id: "clear", product: "Ultra Clear", manufacturer: "WolfGordon", finish_type: "Satin" }, { pds: true, sds: true }),
    ],
    "09 91 00",
  );
  assert.deepEqual(
    schedule?.products.map((product) => product.product),
    ["Solid Metal · No Sheen", "Ultra Clear · Satin"],
  );
  assert.equal(schedule?.products[1]?.use, "Top coat for Solid Metal");
  assert.equal(schedule?.products[1]?.tds, true);
  assert.equal(schedule?.products[1]?.sds, true);
  assert.deepEqual(
    schedule?.orderedSections.map((row) => row.product),
    ["Solid Metal", "Ultra Clear"],
  );
});

test("an item top coat lists that coat and keeps an old catalog pair when the item has none", () => {
  const catalog = [
    ...wolfGordonCatalog,
    {
      id: "bonding",
      product: "Bonding Primer",
      manufacturer: "WolfGordon",
      sheens: ["Primer"],
      is_primer: true,
    },
  ];
  const oldItem = buildPaintSystemSchedule(
    [item({ label: "P-3", product: "Solid Metal", manufacturer: "WolfGordon", sheen: "Satin", primer_override_id: null })],
    catalog.map((product) => (product.id === "solid-metal" ? { ...product, paired_primer_id: "bonding" } : product)),
    [],
    "09 91 00",
  );
  assert.deepEqual(
    oldItem?.products.map((product) => product.product),
    ["Bonding Primer", "Solid Metal · No Sheen", "Ultra Clear · Satin"],
  );

  const clearItem = buildPaintSystemSchedule(
    [
      item({
        label: "P-3",
        product: "Solid Metal",
        manufacturer: "WolfGordon",
        sheen: "Satin",
        color: "Silver",
        primer_override_id: null,
        topcoat_product: "Ultra Clear",
        topcoat_type: "clear",
        topcoat_sheen: "Gloss",
      }),
    ],
    catalog.map((product) =>
      product.id === "solid-metal" ? { ...product, paired_primer_id: "bonding", paired_topcoat_id: null } : product,
    ),
    [],
    "09 91 00",
  );
  assert.deepEqual(
    clearItem?.products.map((product) => `${product.use}|${product.product}`),
    ["Primer for Solid Metal|Bonding Primer", "Finish|Solid Metal · Satin", "Top coat for Solid Metal|Ultra Clear · Gloss"],
  );
  assert.equal(clearItem?.marks[0]?.product, "Solid Metal");
  assert.equal(clearItem?.marks[0]?.sheen, "Gloss");
  assert.equal(clearItem?.marks[0]?.topcoat, "Ultra Clear (Gloss)");

  const tintedItem = buildPaintSystemSchedule(
    [
      item({
        label: "P-4",
        product: "Solid Metal",
        manufacturer: "WolfGordon",
        sheen: "Satin",
        color: "Silver",
        primer_override_id: "none",
        topcoat_product: "Ultra Clear",
        topcoat_type: "tinted",
        topcoat_sheen: "Gloss",
      }),
    ],
    catalog,
    [],
    "09 91 00",
  );
  assert.equal(tintedItem?.products.find((product) => product.product.startsWith("Solid Metal"))?.use, "Intermediate");
  assert.equal(tintedItem?.marks[0]?.product, "Solid Metal");
  assert.equal(tintedItem?.marks[0]?.sheen, "Gloss");
  assert.equal(tintedItem?.marks[0]?.topcoat, "Ultra Clear (Gloss, tinted)");
});

test("a packet with no top coat keeps a blank top coat and the finish sheen", () => {
  const schedule = buildPaintSystemSchedule(
    [item({ label: "P-1", product: "Promar 200", manufacturer: "SW", sheen: "Eggshell", primer_override_id: "none" })],
    [{ id: "promar", product: "Promar 200", manufacturer: "SW", sheens: ["Eggshell"] }],
    [section({ id: "egg", product: "Promar 200", manufacturer: "SW", finish_type: "Eggshell" }, { pds: true, sds: true })],
    "09 91 00",
  );
  assert.equal(schedule?.marks[0]?.product, "Promar 200");
  assert.equal(schedule?.marks[0]?.sheen, "Eggshell");
  assert.equal(schedule?.marks[0]?.topcoat, "");
});

test("product summary lists a coat system in application order and notes the coats below", () => {
  const sections = [
    section({ id: "pva", product: "PVA", manufacturer: "SW", finish_type: "Primer" }),
    section({ id: "clear", product: "Ultra Clear", manufacturer: "WolfGordon", finish_type: "Satin" }),
    section({ id: "promar", product: "Promar 200", manufacturer: "SW", finish_type: "Eggshell" }),
    section({ id: "primer", product: "Bonding Primer", manufacturer: "WolfGordon", finish_type: "Primer" }),
    section({ id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "Manufacturer Standard" }),
  ];
  const schedule = buildPaintSystemSchedule(
    [
      item({
        label: "P-3",
        product: "Solid Metal",
        manufacturer: "WolfGordon",
        sheen: "Satin",
        primer_override_id: null,
      }),
    ],
    [
      {
        id: "solid-metal",
        product: "Solid Metal",
        manufacturer: "WolfGordon",
        sheens: ["No Sheen"],
        paired_primer_id: "bonding",
        paired_topcoat_id: "ultra-clear",
      },
      { id: "ultra-clear", product: "Ultra Clear", manufacturer: "WolfGordon", sheens: ["Satin"] },
      { id: "bonding", product: "Bonding Primer", manufacturer: "WolfGordon", sheens: ["Primer"], is_primer: true },
    ],
    sections,
    "09 91 00",
  );
  assert.deepEqual(
    summarySectionsInApplicationOrder(sections, schedule).map((row) => row.product),
    ["PVA", "Bonding Primer", "Solid Metal", "Ultra Clear", "Promar 200"],
  );
  assert.equal(finishOverPrimerNote(sections[4]!, schedule, true), "over Bonding Primer");
  assert.equal(topcoatOverFinishNote(sections[1]!, schedule), "over Solid Metal");
});

test("a saved packet snapshot prints as stored and does not insert a catalog clear", () => {
  const sections = [
    section({ id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "" }, { pds: true, sds: true }),
    section({ id: "clear", product: "Ultra Clear", manufacturer: "WolfGordon", finish_type: "Satin" }, { pds: true, sds: true }),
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
      section_order: ["solid", "clear"],
      products: [
        {
          product: "Solid Metal · Satin",
          use: "Finish",
          tds: true,
          sds: true,
          voc: "150",
          manufacturer: "WolfGordon",
        },
      ],
      marks: [],
    },
    sections,
    wolfGordonCatalog,
  );
  assert.deepEqual(
    schedule.products.map((product) => product.product),
    ["Solid Metal · Satin"],
  );
});

test("a saved packet still lists a clear section when the catalog is unavailable", () => {
  const sections = [
    section({ id: "solid", product: "Solid Metal", manufacturer: "WolfGordon", finish_type: "" }, { pds: true, sds: true }),
    section({ id: "clear", product: "Ultra Clear", manufacturer: "WolfGordon", finish_type: "Satin" }, { pds: true, sds: true }),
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
      section_order: ["solid", "clear"],
      products: [
        {
          product: "Solid Metal · Satin",
          use: "Finish",
          tds: true,
          sds: true,
          voc: "150",
          manufacturer: "WolfGordon",
        },
      ],
      marks: [],
    },
    sections,
  );
  assert.equal(schedule.products.some((product) => product.product.startsWith("Ultra Clear")), false);
  assert.deepEqual(
    schedule.products.map((product) => product.product),
    ["Solid Metal · Satin"],
  );
});

test("a primer with VOC saved on the Primer sheen still prints that VOC", () => {
  const schedule = buildPaintSystemSchedule(
    [item({ label: "P-6", product: "Scuff Tuff", manufacturer: "SW", sheen: "Eggshell", primer_override_id: "pro-cryl" })],
    [
      { id: "scuff", product: "Scuff Tuff", manufacturer: "SW", sheens: ["Eggshell"], voc: "<50" },
      {
        id: "pro-cryl",
        product: "Pro Cryl",
        manufacturer: "SW",
        sheens: ["Primer"],
        is_primer: true,
        vocBySheen: { Primer: "<50" },
      },
    ],
    [
      section({ id: "primer", product: "Pro Cryl", manufacturer: "SW", finish_type: "Primer" }, { pds: true, sds: true }),
      section({ id: "finish", product: "Scuff Tuff", manufacturer: "SW", finish_type: "Eggshell" }, { pds: true, sds: true }),
    ],
    "09 91 00",
  );
  const primer = schedule?.products.find((product) => product.product === "Pro Cryl");
  assert.equal(primer?.voc, "<50");
});

test("a saved packet refreshes a primer VOC that was stored blank", () => {
  const schedule = paintScheduleFromSnapshot(
    {
      spec_section: "09 91 00",
      rows: [
        {
          labels: ["P-6"],
          finish: "Scuff Tuff",
          manufacturer: "SW",
          sheen: "Eggshell",
          primer_id: "pro-cryl",
          primer_name: "Pro Cryl",
          self_priming: false,
        },
      ],
      section_order: ["primer", "finish"],
      products: [
        { product: "Pro Cryl", use: "Primer for Scuff Tuff", tds: true, sds: true, voc: "", manufacturer: "" },
        { product: "Scuff Tuff · Eggshell", use: "Finish", tds: true, sds: true, voc: "<50", manufacturer: "SW" },
      ],
      marks: [],
    },
    [
      section({ id: "primer", product: "Pro Cryl", manufacturer: "SW", finish_type: "Primer" }, { pds: true, sds: true }),
      section({ id: "finish", product: "Scuff Tuff", manufacturer: "SW", finish_type: "Eggshell" }, { pds: true, sds: true }),
    ],
    [
      { id: "scuff", product: "Scuff Tuff", manufacturer: "SW", sheens: ["Eggshell"], voc: "<50" },
      {
        id: "pro-cryl",
        product: "Pro Cryl",
        manufacturer: "SW",
        sheens: ["Primer"],
        is_primer: true,
        vocBySheen: { Primer: "<50" },
      },
    ],
  );
  assert.equal(schedule.products.find((product) => product.product === "Pro Cryl")?.voc, "<50");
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
