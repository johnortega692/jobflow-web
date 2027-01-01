import {
  findCatalogPaintProduct,
  paintProductTopcoat,
  parseSheenSelection,
  type PaintProduct,
} from "./paintCatalog.js";
import { paintManufacturerFullName } from "./paintManufacturerName.js";
import { formatRevisionTag, formatSubmittalNumberDisplay } from "./printCore.js";
import { sectionHasAnyAttachment } from "./sdsSectionModel.js";
import type { PaintItem, PaintPackageProductLink, SdsSection } from "../types/tradeDocuments";

type ScheduleMark = {
  label: string;
  color: string;
  location: string;
};

export type PaintPackageGroup = {
  key: string;
  manufacturer: string;
  product: string;
  sheen: string;
  specSection: string;
  marks: ScheduleMark[];
  /** Finish products this primer is for. Blank on a finish group. */
  primerFor?: string;
  /** Color product this top coat covers. Blank on a finish group. */
  topcoatFor?: string;
};

export type PaintPackageMerge = {
  sections: SdsSection[];
  added: number;
  updated: number;
};

export type PaintPackageGap = {
  key: string;
  label: string;
};

export type PaintPackageGaps = {
  /** Products on the color schedule with no matching package section. */
  scheduleOnly: string[];
  /** Same products as scheduleOnly, with the key used to store a manual link. */
  unmatched: PaintPackageGap[];
  /** Paint package sections that are not on the color schedule. */
  packageOnly: string[];
};

export function paintPackageSectionChoiceLabel(section: SdsSection): string {
  const title = [paintManufacturerFullName(section.manufacturer), section.product.trim()].filter(Boolean).join(" · ");
  const finish = section.finish_type.trim();
  if (title && finish) return `${title} · ${finish}`;
  return title || finish || "Untitled section";
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

/** "Semi-Gloss" and "Semi - Gloss" are the same sheen. */
export function sheenMatchKey(value: string): string {
  return norm(value).replace(/\s*-\s*/g, "-").replace(/\s+/g, " ");
}

const MANUFACTURER_ALIASES: Record<string, string> = {
  de: "de",
  "dunn edwards": "de",
  "dunn-edwards": "de",
  sw: "sw",
  "sherwin williams": "sw",
  "sherwin-williams": "sw",
  ppg: "ppg",
  bm: "bm",
  "benjamin moore": "bm",
  behr: "behr",
  vista: "vista",
};

function manufacturerKey(value: string): string {
  const key = norm(value);
  return MANUFACTURER_ALIASES[key] ?? key;
}

/**
 * Vendor that sells this line's product. The line's manufacturer can hold the color's brand
 * (an SW color in a Dunn-Edwards product), so the catalog wins when it knows the product.
 */
export function paintItemProductVendor(
  item: { product: string; manufacturer: string },
  products: PaintProduct[] = [],
): string {
  const name = norm(item.product);
  const own = item.manufacturer.trim();
  if (!name || !products.length) return own;
  const vendors = products
    .filter((product) => norm(product.product) === name)
    .map((product) => product.manufacturer.trim())
    .filter(Boolean);
  if (!vendors.length) return own;
  const ownKey = manufacturerKey(own);
  return vendors.find((vendor) => manufacturerKey(vendor) === ownKey) ?? vendors[0]!;
}

function manufacturerFitsProduct(manufacturer: string, product: string): boolean {
  const mfr = manufacturerKey(manufacturer);
  const name = norm(product);
  return Boolean(mfr) && (name === mfr || name.startsWith(`${mfr} `) || name.startsWith(`${mfr}-`));
}

/** Same product and sheen. Dunn Edwards and DE count as one manufacturer. Spec does not. */
export function samePaintPackageProduct(
  left: { manufacturer: string; product: string; sheen: string },
  right: { manufacturer: string; product: string; sheen: string },
): boolean {
  if (norm(left.product) !== norm(right.product) || sheenMatchKey(left.sheen) !== sheenMatchKey(right.sheen)) return false;
  const a = manufacturerKey(left.manufacturer);
  const b = manufacturerKey(right.manufacturer);
  if (!a || !b) return true;
  if (a === b) return true;
  return manufacturerFitsProduct(left.manufacturer, left.product) || manufacturerFitsProduct(right.manufacturer, right.product);
}

/**
 * Sheens that can put this line on a packet. A finish with a linked top coat is stored
 * at the color's own sheen, often No Sheen, while the paint row keeps the clear's sheen.
 */
function packetSheensForItem(item: PaintItem, products: PaintProduct[]): string[] {
  const sheens = paintSheenParts(item.sheen);
  if (!products.length) return sheens;
  const catalog =
    findCatalogPaintProduct(products, item.product, item.manufacturer) ??
    findCatalogPaintProduct(products, item.product);
  if (!paintProductTopcoat(catalog, products)) return sheens;
  const extras = [
    (catalog?.sheens ?? []).map((sheen) => sheen.trim()).find(Boolean) ?? "",
    "No Sheen",
    "",
  ];
  for (const sheen of extras) {
    if (!sheens.some((entry) => sheenMatchKey(entry) === sheenMatchKey(sheen))) sheens.push(sheen);
  }
  return sheens;
}

/** Paint lines whose product and sheen match a section in this package. */
export function paintItemsInPackage(
  items: PaintItem[],
  sections: SdsSection[],
  products: PaintProduct[] = [],
): PaintItem[] {
  return items.filter((item) => itemMatchesPackageSection(item, sections, products));
}

function itemMatchesPackageSection(
  item: PaintItem,
  sections: SdsSection[],
  products: PaintProduct[] = [],
): boolean {
  if (!item.product.trim() && !item.manufacturer.trim()) return false;
  return packetSheensForItem(item, products).some((sheen) =>
    sections.some((section) =>
      samePaintPackageProduct(
        { manufacturer: item.manufacturer, product: item.product, sheen },
        { manufacturer: section.manufacturer, product: section.product, sheen: section.finish_type },
      ),
    ),
  );
}

/** Labels written into a package section when the color schedule is imported. */
export function labelsAssignedOnSections(sections: SdsSection[], items: PaintItem[]): Set<string> {
  const known = new Set(items.map((item) => item.label.trim().toLowerCase()).filter(Boolean));
  const found = new Set<string>();
  for (const section of sections) {
    for (const part of section.color.split(";")) {
      const head = part.split(/\s+[—–-]\s+/)[0] ?? "";
      const token = head.trim().split(/\s+/)[0]?.trim().toLowerCase() ?? "";
      if (token && known.has(token)) found.add(token);
    }
  }
  return found;
}

/**
 * Lines listed on this package's sections stay with this package.
 * A line listed only on another package stays there.
 * A line listed on no package falls back to product and sheen.
 */
export function paintItemsForPackageSchedule(
  items: PaintItem[],
  packetSections: SdsSection[],
  otherPackageSections: SdsSection[][] = [],
  products: PaintProduct[] = [],
): PaintItem[] {
  const here = labelsAssignedOnSections(packetSections, items);
  const elsewhere = new Set<string>();
  for (const sections of otherPackageSections) {
    for (const label of labelsAssignedOnSections(sections, items)) {
      if (!here.has(label)) elsewhere.add(label);
    }
  }
  const known = new Set([...here, ...elsewhere]);
  return items.filter((item) => {
    const label = item.label.trim().toLowerCase();
    if (label && known.has(label)) return here.has(label);
    return itemMatchesPackageSection(item, packetSections, products);
  });
}

export function paintProductKey(manufacturer: string, product: string, sheen: string): string {
  return [manufacturerKey(manufacturer), norm(product), sheenMatchKey(sheen)].join("|");
}

/** Sheen names known by the catalog, used to split a combined sheen without breaking "Semi-Gloss". */
export function catalogSheenNames(products: PaintProduct[]): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const product of products) {
    for (const sheen of product.sheens ?? []) {
      const name = sheen.trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      names.push(name);
    }
  }
  return names;
}

/**
 * One stored sheen field can hold several finishes: "Flat, Eggshell and Semi-Gloss".
 * Each one needs its own package section so it can carry its own TDS.
 */
export function paintSheenParts(sheen: string, catalogSheens: string[] = []): string[] {
  const parts = parseSheenSelection(sheen, catalogSheens);
  if (parts.length) return parts;
  const trimmed = sheen.trim();
  return trimmed ? [trimmed] : [""];
}

function productLabel(product: string, manufacturer: string, sheen: string): string {
  const name = product.trim() || manufacturer.trim() || "Product";
  const finish = sheen.trim();
  return finish ? `${name} · ${finish}` : name;
}

function scheduleLine(mark: ScheduleMark): string {
  const head = [mark.label.trim(), mark.color.trim()].filter(Boolean).join(" ");
  const location = mark.location.trim();
  if (head && location) return `${head} — ${location}`;
  return head || location;
}

/** Color column: each mark and color. Notes stay the sheet list. */
export function paintPackageUseField(group: PaintPackageGroup): string {
  return group.marks.map(scheduleLine).filter(Boolean).join("; ");
}

export function groupPaintItemsForPackage(
  items: PaintItem[],
  specForItem: (item: PaintItem) => string,
  products: PaintProduct[] = [],
): PaintPackageGroup[] {
  const groups: PaintPackageGroup[] = [];
  const indexByKey = new Map<string, number>();
  const catalogSheens = catalogSheenNames(products);

  for (const item of items) {
    if (!item.product.trim() && !item.manufacturer.trim()) continue;
    const vendor = paintItemProductVendor(item, products);
    const catalogProduct = products.find(
      (product) =>
        norm(product.product) === norm(item.product) &&
        manufacturerKey(product.manufacturer) === manufacturerKey(vendor),
    );
    const packetManufacturer = catalogProduct?.product_manufacturer?.trim() || vendor;
    const specSection = specForItem(item).trim();
    const mark = {
      label: item.label.trim(),
      color: item.color.trim(),
      location: item.floor.trim(),
    };
    for (const sheen of paintSheenParts(item.sheen, catalogSheens)) {
      const key = `${paintProductKey(packetManufacturer, item.product, sheen)}|${norm(specSection)}`;
      let index = indexByKey.get(key);
      if (index === undefined) {
        index = groups.length;
        indexByKey.set(key, index);
        groups.push({
          key,
          manufacturer: paintManufacturerFullName(packetManufacturer),
          product: item.product.trim(),
          sheen,
          specSection,
          marks: [],
        });
      }
      groups[index]!.marks.push(mark);
    }
  }

  return groups;
}

export function paintPackageSectionsFromGroups(groups: PaintPackageGroup[]): SdsSection[] {
  return groups.map((group) => ({
    id: crypto.randomUUID(),
    category: "Paint" as const,
    spec_section: group.specSection,
    manufacturer: group.manufacturer,
    product: group.product,
    finish_type: group.sheen,
    system_material: /exterior/i.test(group.specSection) ? "Exterior Paint" : "Interior Paint",
    color: paintPackageUseField(group),
    size: "",
    intended_use: "",
    attachments: {},
  }));
}

function sectionProduct(section: SdsSection): { manufacturer: string; product: string; sheen: string } {
  return {
    manufacturer: section.manufacturer,
    product: section.product,
    sheen: section.finish_type,
  };
}

/**
 * Refresh marks, colors, and locations on the existing product row.
 * A row that already has sheets wins over an empty duplicate. A new product is appended.
 */
export function mergePaintPackageSections(existing: SdsSection[], imported: SdsSection[]): PaintPackageMerge {
  const sections = existing.map((section) => ({ ...section, attachments: { ...section.attachments } }));
  const used = new Set<string>();
  const drop = new Set<string>();
  let added = 0;
  let updated = 0;

  for (const row of imported) {
    const incoming = sectionProduct(row);
    const matches = sections
      .map((section, index) => ({ section, index }))
      .filter(({ section }) => !used.has(section.id) && samePaintPackageProduct(sectionProduct(section), incoming));
    matches.sort((a, b) => Number(sectionHasAnyAttachment(b.section)) - Number(sectionHasAnyAttachment(a.section)));
    const chosen = matches[0];
    if (!chosen) {
      sections.push(row);
      used.add(row.id);
      added += 1;
      continue;
    }
    const current = chosen.section;
    used.add(current.id);
    sections[chosen.index] = {
      ...current,
      color: row.color,
      intended_use: "",
      spec_section: current.spec_section.trim() || row.spec_section,
      system_material: current.system_material.trim() || row.system_material,
    };
    updated += 1;
    for (const extra of matches.slice(1)) {
      if (!sectionHasAnyAttachment(extra.section)) drop.add(extra.section.id);
      used.add(extra.section.id);
    }
  }

  return {
    sections: sections.filter((section) => !drop.has(section.id)),
    added,
    updated,
  };
}

export function suggestPaintPackageTargets(
  groups: PaintPackageGroup[],
  sections: SdsSection[],
): Record<string, string | null> {
  const taken = new Set<string>();
  const targets: Record<string, string | null> = {};
  for (const group of groups) {
    const matches = sections.filter(
      (section) => !taken.has(section.id) && sectionMatchesGroup(section, group),
    );
    matches.sort(
      (a, b) => Number(sectionHasAnyAttachment(b)) - Number(sectionHasAnyAttachment(a)),
    );
    const id = matches[0]?.id ?? null;
    targets[group.key] = id;
    if (id) taken.add(id);
  }
  return targets;
}

/**
 * Put each schedule product on the section the user picked.
 * Sheets on that section stay. A blank target adds a new section.
 */
export function applyPaintPackageChoices(
  existing: SdsSection[],
  groups: PaintPackageGroup[],
  targets: Record<string, string | null>,
): PaintPackageMerge {
  const sections = existing.map((section) => ({ ...section, attachments: { ...section.attachments } }));
  const used = new Set<string>();
  let added = 0;
  let updated = 0;
  const built = new Map(paintPackageSectionsFromGroups(groups).map((section, index) => [groups[index]!.key, section]));

  for (const group of groups) {
    const row = built.get(group.key);
    if (!row) continue;
    const targetId = targets[group.key] ?? null;
    const index = targetId ? sections.findIndex((section) => section.id === targetId) : -1;
    if (index === -1 || (targetId && used.has(targetId))) {
      sections.push(row);
      added += 1;
      continue;
    }
    used.add(targetId!);
    const current = sections[index]!;
    sections[index] = {
      ...current,
      product: row.product || current.product,
      manufacturer: paintManufacturerFullName(current.manufacturer.trim() || row.manufacturer),
      finish_type: row.finish_type || current.finish_type,
      color: row.color,
      intended_use: row.intended_use,
      spec_section: current.spec_section.trim() || row.spec_section,
      system_material: current.system_material.trim() || row.system_material,
    };
    updated += 1;
  }

  return { sections, added, updated };
}

export function paintPackageImportSummary(added: number, updated: number): string {
  const addedLabel = `${added} product${added === 1 ? "" : "s"}`;
  const updatedLabel = `${updated} product${updated === 1 ? "" : "s"}`;
  if (added && updated) {
    return `Added ${addedLabel} and refreshed ${updatedLabel} from the color schedule. Attachments were left in place.`;
  }
  if (added) return `Added ${addedLabel} from the color schedule.`;
  if (updated) return `Refreshed marks and colors on ${updatedLabel}. Attachments were left in place.`;
  return "Color schedule already matches this packet.";
}

function sectionMatchesGroup(section: SdsSection, group: PaintPackageGroup): boolean {
  return samePaintPackageProduct(sectionProduct(section), {
    manufacturer: group.manufacturer,
    product: group.product,
    sheen: group.sheen,
  });
}

export function paintPackageGaps(
  groups: PaintPackageGroup[],
  sections: SdsSection[],
  links: PaintPackageProductLink[] = [],
): PaintPackageGaps {
  const used = new Set<string>();
  const sectionById = new Map(sections.map((section) => [section.id, section]));
  const linkByGroup = new Map<string, string>();
  for (const link of links) {
    const groupKey = link.group_key.trim();
    const sectionId = link.section_id.trim();
    if (!groupKey || !sectionId || !sectionById.has(sectionId)) continue;
    linkByGroup.set(groupKey, sectionId);
  }
  const scheduleOnly: string[] = [];
  const unmatched: PaintPackageGap[] = [];

  for (const group of groups) {
    const linkedId = linkByGroup.get(group.key);
    const linked = linkedId ? sectionById.get(linkedId) : undefined;
    if (linked && !used.has(linked.id)) {
      used.add(linked.id);
      continue;
    }
    const match = sections.find((section) => !used.has(section.id) && sectionMatchesGroup(section, group));
    if (!match) {
      const label = productLabel(group.product, group.manufacturer, group.sheen);
      scheduleOnly.push(label);
      unmatched.push({ key: group.key, label });
      continue;
    }
    used.add(match.id);
  }

  const packageOnly = sections
    .filter((section) => section.category === "Paint")
    .filter((section) => section.product.trim() || section.manufacturer.trim())
    .filter((section) => !used.has(section.id))
    .filter((section) => !groups.some((group) => sectionMatchesGroup(section, group)))
    .map((section) => productLabel(section.product, section.manufacturer, section.finish_type));

  return { scheduleOnly, unmatched, packageOnly };
}

function bulletList(title: string, items: string[]): string {
  if (!items.length) return "";
  return `${title}\n${items.map((item) => `• ${item}`).join("\n")}`;
}

export function paintSchedulePackageWarning(
  gaps: PaintPackageGaps,
  packageNumber: number,
  packageHasSections: boolean,
): string {
  if (!gaps.scheduleOnly.length && !gaps.packageOnly.length) return "";
  const where = packageHasSections
    ? `packet #${formatSubmittalNumberDisplay(packageNumber)}`
    : "the product packet";
  return [
    bulletList(`These products are on the color schedule and not in ${where}:`, gaps.scheduleOnly),
    bulletList("These packet sections are not on the color schedule:", gaps.packageOnly),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function packageScheduleWarning(gaps: PaintPackageGaps, paintNumber: number): string {
  const number = formatSubmittalNumberDisplay(paintNumber);
  return [
    bulletList(`These products are on paint submittal #${number} and not in this packet:`, gaps.scheduleOnly),
    bulletList("These packet sections are not on the color schedule:", gaps.packageOnly),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function colorScheduleCoverValue(submittalNumber: number, revisionNumber: number): string {
  const number = `Submittal #${formatSubmittalNumberDisplay(submittalNumber)}`;
  const revision = formatRevisionTag(revisionNumber);
  return revision ? `${number} ${revision}` : number;
}

export function productPackagePdfNote(packageNumber: number): string {
  return `Product data: Packet #${formatSubmittalNumberDisplay(packageNumber)}`;
}

export function paintPackageStatusLine(
  gaps: PaintPackageGaps,
  packageNumber: number,
  packageHasSections: boolean,
  scheduleHasProducts: boolean,
): { tone: "ok" | "warn"; text: string } | null {
  if (!scheduleHasProducts && !gaps.packageOnly.length) return null;
  if (!gaps.scheduleOnly.length && !gaps.packageOnly.length && packageHasSections) {
    return {
      tone: "ok",
      text: `Packet #${formatSubmittalNumberDisplay(packageNumber)} includes every product on this schedule.`,
    };
  }
  const parts: string[] = [];
  if (gaps.scheduleOnly.length) {
    const where = packageHasSections
      ? `packet #${formatSubmittalNumberDisplay(packageNumber)}`
      : "the product packet";
    parts.push(`Not in ${where}: ${gaps.scheduleOnly.join(", ")}`);
  }
  if (gaps.packageOnly.length) {
    parts.push(`Packet sections not on this schedule: ${gaps.packageOnly.join(", ")}`);
  }
  return { tone: "warn", text: parts.join(" · ") };
}
