import assert from "node:assert/strict";
import test from "node:test";
import {
  buildPaintSystemSchedule,
  paintPackageGroupsFromSchedule,
  paintScheduleFromSnapshot,
} from "./paintSystemSchedule.ts";
import {
  applyPaintPackageChoices,
  paintItemsForPackageSchedule,
} from "./paintPackageLink.ts";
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

test("a saved packet list that omitted the top coat still shows the clear", () => {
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
    ["Solid Metal · Satin", "Ultra Clear · Satin"],
  );
  assert.equal(schedule.products[1]?.use, "Top coat for Solid Metal");
  assert.equal(schedule.products[1]?.tds, true);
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
  assert.equal(schedule.products.some((product) => product.product.startsWith("Ultra Clear")), true);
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

const coatCatalog: PaintProduct[] = [
  {
    id: "solid-metal",
    product: "Solid Metal",
    manufacturer: "WolfGordon",
    sheens: ["No Sheen"],
    paired_primer_id: "vinylastic",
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
  {
    id: "vinylastic",
    product: "Vinylastic Plus",
    manufacturer: "SW",
    sheens: ["Primer"],
    is_primer: true,
    voc: "<50",
  },
  {
    id: "pro-cryl",
    product: "Pro Cryl",
    manufacturer: "SW",
    sheens: ["Primer"],
    is_primer: true,
    voc: "<50",
  },
];

function rebuiltPacket(items: PaintItem[], catalog: PaintProduct[]) {
  const groups = paintPackageGroupsFromSchedule(items, () => "09 91 00", catalog);
  const merged = applyPaintPackageChoices(
    [],
    groups,
    Object.fromEntries(groups.map((group) => [group.key, null])),
  );
  const packageItems = paintItemsForPackageSchedule(items, merged.sections, [], catalog);
  return {
    groups,
    sections: merged.sections,
    packageItems,
    schedule: buildPaintSystemSchedule(packageItems, catalog, merged.sections, "09 91 00"),
  };
}

test("a rebuilt packet lists primer, finish, and linked top coat", () => {
  const rebuilt = rebuiltPacket(
    [item({ label: "P-3", product: "Solid Metal", manufacturer: "WolfGordon", sheen: "Satin", color: "Solid Metal Silver", primer_override_id: null })],
    coatCatalog,
  );
  assert.deepEqual(
    rebuilt.groups.map((group) => group.product),
    ["Vinylastic Plus", "Solid Metal", "Ultra Clear"],
  );
  assert.deepEqual(
    rebuilt.schedule?.products.map((product) => product.product),
    ["Vinylastic Plus", "Solid Metal · No Sheen", "Ultra Clear · Satin"],
  );
  assert.equal(rebuilt.schedule?.products[0]?.use, "Primer for Solid Metal");
  assert.equal(rebuilt.schedule?.products[2]?.use, "Top coat for Solid Metal");
});

test("a surface primer override puts that primer on the rebuilt packet, not the catalog pair", () => {
  const rebuilt = rebuiltPacket(
    [item({
      label: "P-3",
      product: "Solid Metal",
      manufacturer: "WolfGordon",
      sheen: "Satin",
      color: "Solid Metal Silver",
      primer_override_id: "pro-cryl",
    })],
    coatCatalog,
  );
  assert.deepEqual(
    rebuilt.schedule?.products.map((product) => product.product),
    ["Pro Cryl", "Solid Metal · No Sheen", "Ultra Clear · Satin"],
  );
  assert.equal(rebuilt.schedule?.products[0]?.use, "Primer for Solid Metal");
  assert.equal(rebuilt.schedule?.products.some((product) => product.product === "Vinylastic Plus"), false);
});

test("an unlabeled top-coat finish still joins the packet color sheen and lists every coat", () => {
  const rebuilt = rebuiltPacket(
    [item({
      label: "",
      product: "Solid Metal",
      manufacturer: "WolfGordon",
      sheen: "Satin",
      color: "Solid Metal Silver",
      primer_override_id: "pro-cryl",
    })],
    coatCatalog,
  );
  assert.equal(rebuilt.packageItems.length, 1);
  assert.deepEqual(
    rebuilt.schedule?.products.map((product) => product.product),
    ["Pro Cryl", "Solid Metal · No Sheen", "Ultra Clear · Satin"],
  );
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
