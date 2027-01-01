import {
  catalogVocForSheen,
  effectivePaintPrimer,
  findCatalogPaintProduct,
  paintProductTopcoat,
  type PaintProduct,
} from "./paintCatalog";
import { paintManufacturerFullName } from "./paintManufacturerName";
import { paintItemIsPlaceholder } from "./paintItemLabels";
import {
  effectivePaintTopcoat,
  paintItemPrintedSheen,
  paintItemTopcoatPrintText,
} from "./paintItemCoats";
import {
  catalogSheenNames,
  groupPaintItemsForPackage,
  paintItemProductVendor,
  paintSheenParts,
  samePaintPackageProduct,
  sheenMatchKey,
  type PaintPackageGroup,
} from "./paintPackageLink";
import { sectionHasAttachment, sortSdsSectionsBySpec } from "./sdsSectionModel";
import {
  leadSpecSection,
  paintItemSpecSection,
  type PaintItem,
  type PaintPackageScheduleSnapshot,
  type PaintSubmittalData,
  type SdsSection,
} from "../types/tradeDocuments";

export type PaintSystemRow = {
  finishName: string;
  /** Second line under the finish. Blank when the catalog finish has no paired primer. */
  primerLine: string;
  sheen: string;
  items: string;
  labels: string[];
  manufacturer: string;
  primerName: string;
  primerId: string | null;
  selfPriming: boolean;
  specSection: string;
  topcoatProduct: string;
  topcoatSheen: string;
};

export type PaintScheduleProductRow = {
  product: string;
  /** "Primer for {finish}" or "Finish". */
  use: string;
  tds: boolean;
  sds: boolean;
  /** VOC in g/L, or blank when the catalog product has none. */
  voc: string;
  manufacturer: string;
};

/** One row of the finish schedule: a paint label, then its color, product, sheen, and primer. */
export type PaintScheduleMark = {
  label: string;
  color: string;
  location: string;
  product: string;
  manufacturer: string;
  sheen: string;
  primerName: string;
  selfPriming: boolean;
  missing: boolean;
  /** Printed top coat. Blank when this label has none. */
  topcoat: string;
};

export type PaintSystemSchedule = {
  specSection: string;
  systems: PaintSystemRow[];
  /** Finish schedule, one row per paint label. */
  marks: PaintScheduleMark[];
  products: PaintScheduleProductRow[];
  /** Package sections in primer-then-finish order. Copies may carry the finish spec so a divider does not split the pair. */
  orderedSections: SdsSection[];
};

export function paintSchedulePrimerText(mark: Pick<PaintScheduleMark, "primerName" | "selfPriming" | "missing">): string {
  if (mark.primerName.trim()) return mark.primerName.trim();
  if (mark.selfPriming) return "self-priming";
  if (mark.missing) return "No primer";
  return "";
}

/** Small note for a finish row on the product summary: "over Vinylastic Plus" or "self-priming". */
export function finishOverPrimerNote(
  section: SdsSection,
  schedule: PaintSystemSchedule | null,
  matchByProduct = false,
): string {
  if (!schedule) return "";
  let matches = schedule.systems.filter((system) =>
    samePaintPackageProduct(
      { manufacturer: section.manufacturer, product: section.product, sheen: section.finish_type },
      { manufacturer: system.manufacturer, product: system.finishName, sheen: system.sheen },
    ),
  );
  if (!matches.length && matchByProduct) {
    matches = schedule.systems.filter((system) =>
      samePaintPackageProduct(
        { manufacturer: section.manufacturer, product: section.product, sheen: "" },
        { manufacturer: system.manufacturer, product: system.finishName, sheen: "" },
      ),
    );
  }
  if (!matches.length) return "";
  const primerNames = [...new Set(matches.map((system) => system.primerName.trim()).filter(Boolean))];
  if (primerNames.length === 1) return `over ${primerNames[0]}`;
  if (primerNames.length > 1) return primerNames.map((name) => `over ${name}`).join("; ");
  if (matches.some((system) => system.selfPriming)) return "self-priming";
  return "";
}

function scheduleProductName(product: string): string {
  const at = product.lastIndexOf(" · ");
  return (at < 0 ? product : product.slice(0, at)).trim();
}

function topcoatFinishes(section: SdsSection, schedule: PaintSystemSchedule): string[] {
  const finishes: string[] = [];
  const add = (name: string) => {
    const trimmed = name.trim();
    if (trimmed && !finishes.some((entry) => norm(entry) === norm(trimmed))) finishes.push(trimmed);
  };
  for (const system of schedule.systems) {
    if (system.topcoatProduct && norm(system.topcoatProduct) === norm(section.product)) add(system.finishName);
  }
  for (const product of schedule.products) {
    if (!product.use.startsWith("Top coat for ")) continue;
    if (norm(scheduleProductName(product.product)) !== norm(section.product)) continue;
    for (const finish of product.use.slice("Top coat for ".length).split(",")) add(finish);
  }
  return finishes;
}

/** Small note for a top-coat row on the product summary: "over Solid Metal". */
export function topcoatOverFinishNote(section: SdsSection, schedule: PaintSystemSchedule | null): string {
  if (!schedule) return "";
  const finishes = topcoatFinishes(section, schedule);
  if (finishes.length === 1) return `over ${finishes[0]}`;
  if (finishes.length > 1) return finishes.map((name) => `over ${name}`).join("; ");
  return "";
}

function sectionForProduct(sections: SdsSection[], name: string, used: Set<string>): SdsSection | undefined {
  if (!name.trim()) return undefined;
  return sections.find((section) => !used.has(section.id) && norm(section.product) === norm(name));
}

/**
 * Product summary order. Each coat system is listed primer, finish, then top coat,
 * at the first place any of those products already appears. Other products keep their order.
 */
export function summarySectionsInApplicationOrder(
  sections: SdsSection[],
  schedule: PaintSystemSchedule | null,
): SdsSection[] {
  const ordered = sortSdsSectionsBySpec(sections);
  if (!schedule?.systems.length) return ordered;
  const result: SdsSection[] = [];
  const used = new Set<string>();
  const emit = (section: SdsSection | undefined) => {
    if (!section || used.has(section.id)) return;
    used.add(section.id);
    result.push(section);
  };
  for (const section of ordered) {
    if (used.has(section.id)) continue;
    const system = schedule.systems.find((row) => {
      const topcoat = row.topcoatProduct || topcoatFinishesProduct(schedule, row.finishName);
      return (
        (row.primerName && norm(section.product) === norm(row.primerName)) ||
        norm(section.product) === norm(row.finishName) ||
        (topcoat && norm(section.product) === norm(topcoat))
      );
    });
    if (!system) {
      emit(section);
      continue;
    }
    const topcoat = system.topcoatProduct || topcoatFinishesProduct(schedule, system.finishName);
    emit(sectionForProduct(ordered, system.primerName, used));
    emit(sectionForProduct(ordered, system.finishName, used));
    emit(sectionForProduct(ordered, topcoat, used));
    emit(section);
  }
  return result;
}

function topcoatFinishesProduct(schedule: PaintSystemSchedule, finishName: string): string {
  const fromSystem = schedule.systems.find((system) => norm(system.finishName) === norm(finishName))?.topcoatProduct ?? "";
  if (fromSystem.trim()) return fromSystem.trim();
  const row = schedule.products.find((product) => {
    if (!product.use.startsWith("Top coat for ")) return false;
    return product.use
      .slice("Top coat for ".length)
      .split(",")
      .some((finish) => norm(finish) === norm(finishName));
  });
  return row ? scheduleProductName(row.product) : "";
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

function productVoc(products: PaintProduct[], name: string, manufacturer: string, sheen = ""): string {
  const product = findCatalogPaintProduct(products, name, manufacturer);
  if (!product) return "";
  const finish = sheen.trim() || (product.is_primer ? "Primer" : "");
  return catalogVocForSheen(product, finish);
}

function sectionMatchesProduct(section: SdsSection, name: string): boolean {
  return norm(section.product) === norm(name);
}

/** Blank and "No sheen" are the same packet finish. */
function packetSheenKey(value: string): string {
  const key = sheenMatchKey(value);
  return key === "no sheen" ? "" : key;
}

function hasKind(
  sections: SdsSection[],
  name: string,
  kind: "product_data" | "sds",
  sheen = "",
): boolean {
  const finishKey = packetSheenKey(sheen);
  const productSections = sections.filter((section) => sectionMatchesProduct(section, name));
  const productHasSheen = productSections.some((section) => packetSheenKey(section.finish_type));
  return productSections.some((section) => {
    if (!sectionHasAttachment(section, kind)) return false;
    const sectionKey = packetSheenKey(section.finish_type);
    if (!finishKey || !sectionKey) {
      // A blank packet finish still counts when this product has no sheen-specific section.
      return !finishKey || !productHasSheen;
    }
    return sectionKey === finishKey;
  });
}

function scheduleProductBaseName(product: string): { name: string; sheen: string } {
  const at = product.lastIndexOf(" · ");
  if (at < 0) return { name: product, sheen: "" };
  return { name: product.slice(0, at), sheen: product.slice(at + 3) };
}

type SystemDraft = {
  key: string;
  finishName: string;
  manufacturer: string;
  sheen: string;
  primerName: string;
  primerLine: string;
  specSection: string;
  labels: string[];
  primerId: string | null;
  selfPriming: boolean;
  topcoatProduct: string;
  topcoatSheen: string;
  topcoatTinted: boolean;
  topcoatFromCatalog: boolean;
  topcoatNone: boolean;
};

type MarkDraft = {
  label: string;
  color: string;
  locations: string[];
  product: string;
  manufacturer: string;
  sheens: string[];
  primerName: string;
  selfPriming: boolean;
  missing: boolean;
  topcoat: string;
};

function compareScheduleLabels(a: string, b: string): number {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function finishScheduleMarks(drafts: MarkDraft[]): PaintScheduleMark[] {
  return drafts
    .map((mark) => ({
      label: mark.label,
      color: mark.color,
      location: mark.locations.join(", "),
      product: mark.product,
      manufacturer: mark.manufacturer,
      sheen: mark.sheens.join(", "),
      primerName: mark.primerName,
      selfPriming: mark.selfPriming,
      missing: mark.missing,
      topcoat: mark.topcoat,
    }))
    .sort(
      (a, b) =>
        compareScheduleLabels(a.label, b.label) ||
        a.product.localeCompare(b.product) ||
        a.color.localeCompare(b.color),
    );
}

function packetFinishMatches(sectionSheen: string, wantedSheen: string): boolean {
  return packetSheenKey(sectionSheen) === packetSheenKey(wantedSheen);
}

function matchFinishSection(sections: SdsSection[], system: SystemDraft, used: Set<string>): SdsSection | undefined {
  const target = {
    manufacturer: system.manufacturer,
    product: system.finishName,
    sheen: system.sheen,
  };
  const unused = sections.filter((section) => !used.has(section.id));
  const exact = unused.find((section) =>
    samePaintPackageProduct(
      { manufacturer: section.manufacturer, product: section.product, sheen: section.finish_type },
      target,
    ),
  );
  if (exact) return exact;
  return unused.find(
    (section) =>
      samePaintPackageProduct(
        { manufacturer: section.manufacturer, product: section.product, sheen: "" },
        { ...target, sheen: "" },
      ) && packetFinishMatches(section.finish_type, system.sheen),
  );
}

function catalogColorSheen(product: PaintProduct | undefined): string {
  return (product?.sheens ?? []).map((sheen) => sheen.trim()).find(Boolean) ?? "";
}

function topcoatSheenFor(chosen: string, topcoat: PaintProduct): string {
  const value = chosen.trim();
  const clearNames = new Set((topcoat.sheens ?? []).map((sheen) => sheen.trim().toLowerCase()));
  if (value && value.toLowerCase() !== "no sheen" && (value.toLowerCase() === "tbd" || clearNames.has(value.toLowerCase()))) {
    return value;
  }
  return "TBD";
}

function matchTopcoatSection(
  sections: SdsSection[],
  topcoat: PaintProduct,
  sheen: string,
  used: Set<string>,
): SdsSection | undefined {
  const manufacturer = paintManufacturerFullName(topcoat.manufacturer);
  const matched = matchFinishSection(
    sections,
    {
      key: "",
      finishName: topcoat.product,
      manufacturer,
      sheen,
      primerName: "",
      primerLine: "",
      specSection: "",
      labels: [],
      primerId: null,
      selfPriming: false,
      topcoatProduct: "",
      topcoatSheen: "",
      topcoatTinted: false,
      topcoatFromCatalog: false,
      topcoatNone: false,
    },
    used,
  );
  if (matched) return matched;
  return sections.find((section) => !used.has(section.id) && sectionMatchesProduct(section, topcoat.product));
}

function matchPrimerSection(sections: SdsSection[], primerName: string, used: Set<string>): SdsSection | undefined {
  if (!primerName.trim()) return undefined;
  const matches = sections.filter((section) => !used.has(section.id) && sectionMatchesProduct(section, primerName));
  if (!matches.length) return undefined;
  return (
    matches.find((section) => !section.finish_type.trim() || /primer/i.test(section.finish_type)) ?? matches[0]
  );
}

/** Group finish items by product, effective primer, and sheen. An override is its own row. */
export function buildPaintSystemSchedule(
  items: PaintItem[],
  products: PaintProduct[],
  sections: SdsSection[],
  specSection: string,
): PaintSystemSchedule | null {
  const groups: SystemDraft[] = [];
  const indexByKey = new Map<string, number>();
  const markDrafts: MarkDraft[] = [];
  const markIndex = new Map<string, number>();
  const catalogSheens = catalogSheenNames(products);

  for (const item of items) {
    if (paintItemIsPlaceholder(item) || !item.product.trim()) continue;
    const effect = effectivePaintPrimer(item, products);
    if (effect.isPrimerProduct) continue;
    const primerKey = effect.overridden
      ? `override:${effect.selfPriming ? "none" : effect.primerId}`
      : effect.primerId
        ? `paired:${effect.primerId}`
        : effect.missing
          ? "missing"
          : "none";
    const primerLine = effect.primerName
      ? `over ${effect.primerName}`
      : effect.selfPriming
        ? "self-priming"
        : effect.missing
          ? "No primer"
          : "";
    const resolvedTopcoat = effectivePaintTopcoat(item, products);
    const topcoatKey = resolvedTopcoat.product
      ? `${norm(resolvedTopcoat.product)}|${resolvedTopcoat.type}|${norm(resolvedTopcoat.sheen)}|${resolvedTopcoat.fromCatalog ? "catalog" : "item"}`
      : resolvedTopcoat.source === "none"
        ? "none"
        : "";
    const markKey = [norm(item.label), norm(item.color), norm(item.product), norm(item.manufacturer), primerKey, topcoatKey].join("|");
    let markAt = markIndex.get(markKey);
    if (markAt === undefined) {
      markAt = markDrafts.length;
      markIndex.set(markKey, markAt);
      markDrafts.push({
        label: item.label.trim(),
        color: item.color.trim(),
        locations: [],
        product: item.product.trim(),
        manufacturer: item.manufacturer.trim(),
        sheens: [],
        primerName: effect.primerName,
        selfPriming: effect.selfPriming,
        missing: effect.missing,
        topcoat: paintItemTopcoatPrintText(item, products),
      });
    }
    const mark = markDrafts[markAt]!;
    const location = item.floor.trim();
    if (location && !mark.locations.some((entry) => norm(entry) === norm(location))) mark.locations.push(location);
    const printedSheen = paintItemPrintedSheen(item, products);
    for (const sheen of paintSheenParts(printedSheen, catalogSheens)) {
      if (sheen && !mark.sheens.some((entry) => sheenMatchKey(entry) === sheenMatchKey(sheen))) {
        mark.sheens.push(sheen);
      }
    }
    const systemSheen = resolvedTopcoat.type === "tinted" ? resolvedTopcoat.sheen || item.sheen : item.sheen;
    for (const sheen of paintSheenParts(systemSheen, catalogSheens)) {
      const key = [norm(item.manufacturer), norm(item.product), primerKey, sheenMatchKey(sheen), topcoatKey].join("|");
      let index = indexByKey.get(key);
      if (index === undefined) {
        index = groups.length;
        indexByKey.set(key, index);
        groups.push({
          key,
          finishName: item.product.trim(),
          manufacturer: item.manufacturer.trim(),
          sheen,
          primerName: effect.primerName,
          primerLine,
          specSection: specSection.trim(),
          labels: [],
          primerId: effect.primerId,
          selfPriming: effect.selfPriming,
          topcoatProduct: resolvedTopcoat.product,
          topcoatSheen: resolvedTopcoat.sheen,
          topcoatTinted: resolvedTopcoat.type === "tinted",
          topcoatFromCatalog: resolvedTopcoat.fromCatalog,
          topcoatNone: resolvedTopcoat.source === "none",
        });
      }
      const label = item.label.trim();
      if (label && !groups[index]!.labels.includes(label)) groups[index]!.labels.push(label);
    }
  }

  if (!groups.length) return null;

  const used = new Set<string>();
  const orderedSections: SdsSection[] = [];
  const take = (section: SdsSection | undefined, specOverride?: string) => {
    if (!section || used.has(section.id)) return;
    used.add(section.id);
    orderedSections.push(
      specOverride && specOverride !== section.spec_section ? { ...section, spec_section: specOverride } : section,
    );
  };

  type ListedProduct = {
    product: string;
    manufacturer: string;
    role: "primer" | "finish" | "intermediate" | "topcoat";
    finishes: string[];
    sheen: string;
  };
  const listed: ListedProduct[] = [];
  const listedIndex = new Map<string, number>();
  const listProduct = (
    name: string,
    manufacturer: string,
    role: "primer" | "finish" | "intermediate" | "topcoat",
    finishName: string,
    sheen = "",
  ) => {
    const keyedSheen = role !== "primer" && sheen.trim();
    const key = keyedSheen ? `${norm(name)}|${sheenMatchKey(sheen)}` : norm(name);
    if (!norm(name)) return;
    const existing = listedIndex.get(key);
    if (existing === undefined) {
      listedIndex.set(key, listed.length);
      listed.push({
        product: name.trim(),
        manufacturer,
        role,
        finishes: role !== "finish" && finishName ? [finishName] : [],
        sheen: role === "primer" ? "" : sheen.trim(),
      });
      return;
    }
    const row = listed[existing]!;
    if (role !== "finish" && finishName && !row.finishes.some((finish) => norm(finish) === norm(finishName))) {
      row.finishes.push(finishName);
    }
  };

  for (const system of groups) {
    const catalog = findCatalogPaintProduct(products, system.finishName, system.manufacturer);
    const itemTopcoat = system.topcoatProduct && !system.topcoatFromCatalog
      ? findCatalogPaintProduct(products, system.topcoatProduct) ?? {
          product: system.topcoatProduct,
          manufacturer: "",
          sheens: system.topcoatSheen ? [system.topcoatSheen] : [],
        }
      : undefined;
    const topcoat = system.topcoatNone
      ? undefined
      : itemTopcoat ?? (system.topcoatFromCatalog || !system.topcoatProduct ? paintProductTopcoat(catalog, products) : undefined);
    const finishSheen = (system.topcoatFromCatalog || (!itemTopcoat && topcoat)) ? catalogColorSheen(catalog) : system.sheen;
    const finishSection =
      matchFinishSection(sections, { ...system, sheen: finishSheen }, used) ??
      (topcoat ? matchFinishSection(sections, system, used) : undefined);
    const spec = finishSection?.spec_section.trim() || system.specSection;
    if (system.primerName) {
      take(matchPrimerSection(sections, system.primerName, used), spec);
      listProduct(system.primerName, "", "primer", system.finishName);
    }
    take(finishSection, spec);
    listProduct(
      system.finishName,
      system.manufacturer,
      system.topcoatTinted ? "intermediate" : "finish",
      system.finishName,
      finishSheen,
    );
    if (topcoat) {
      const coatSheen = itemTopcoat
        ? system.topcoatSheen || "TBD"
        : system.topcoatFromCatalog
          ? system.topcoatSheen || topcoatSheenFor(system.sheen, topcoat)
          : topcoatSheenFor(system.sheen, topcoat);
      take(matchTopcoatSection(sections, topcoat, coatSheen, used), spec);
      listProduct(topcoat.product, topcoat.manufacturer, "topcoat", system.finishName, coatSheen);
    }
  }
  for (const section of sortSdsSectionsBySpec(sections.filter((section) => !used.has(section.id)))) take(section);

  return {
    specSection: specSection.trim(),
    systems: groups.map((system) => ({
      finishName: system.finishName,
      primerLine: system.primerLine,
      sheen: system.sheen,
      items: system.labels.join(", "),
      labels: system.labels,
      manufacturer: system.manufacturer,
      primerName: system.primerName,
      primerId: system.primerId,
      selfPriming: system.selfPriming,
      specSection: system.specSection,
      topcoatProduct: system.topcoatProduct,
      topcoatSheen: system.topcoatSheen,
    })),
    marks: finishScheduleMarks(markDrafts),
    products: listed.map((row) => ({
      product: row.sheen ? `${row.product} · ${row.sheen}` : row.product,
      use:
        row.role === "primer"
          ? `Primer for ${row.finishes.join(", ") || "finish"}`
          : row.role === "topcoat"
            ? `Top coat for ${row.finishes.join(", ") || "finish"}`
            : row.role === "intermediate"
              ? "Intermediate"
              : "Finish",
      tds: hasKind(sections, row.product, "product_data", row.sheen),
      sds: hasKind(sections, row.product, "sds", row.sheen),
      voc: productVoc(products, row.product, row.manufacturer, row.sheen),
      manufacturer: row.manufacturer,
    })),
    orderedSections,
  };
}

export function countPaintItemsMissingPrimer(items: PaintItem[], products: PaintProduct[]): number {
  return items.filter((item) => effectivePaintPrimer(item, products).missing).length;
}

/**
 * Finish groups from the color schedule, with one primer section before the first finish that uses it.
 * A primer used by two finishes is one section.
 */
export function paintPackageGroupsFromSchedule(
  items: PaintItem[],
  specForItem: (item: PaintItem) => string,
  products: PaintProduct[],
): PaintPackageGroup[] {
  const finishes = groupPaintItemsForPackage(items, specForItem, products);
  if (!products.length) return finishes;

  const ordered: PaintPackageGroup[] = [];
  const primerAt = new Map<string, number>();
  const colorAt = new Map<string, number>();
  const topcoatAt = new Map<string, number>();
  const catalogSheens = catalogSheenNames(products);

  const belongsToGroup = (item: PaintItem, group: PaintPackageGroup) => {
    if (!item.product.trim() && !item.manufacturer.trim()) return false;
    if (norm(specForItem(item)) !== norm(group.specSection)) return false;
    const vendor = paintItemProductVendor(item, products);
    const itemTopcoat = effectivePaintTopcoat(item, products);
    if (itemTopcoat.product !== (group.topcoatProduct ?? "").trim()) return false;
    if (Boolean(itemTopcoat.source === "none") !== Boolean(group.topcoatNone)) return false;
    return paintSheenParts(item.sheen, catalogSheens).some((sheen) =>
      samePaintPackageProduct(
        { manufacturer: vendor, product: item.product, sheen },
        { manufacturer: group.manufacturer, product: group.product, sheen: group.sheen },
      ),
    );
  };

  for (const group of finishes) {
    for (const item of items) {
      if (!belongsToGroup(item, group) || paintItemIsPlaceholder(item)) continue;
      const effect = effectivePaintPrimer(item, products);
      if (effect.isPrimerProduct || !effect.primerName.trim()) continue;
      const catalog = effect.primerId
        ? products.find((product) => product.id === effect.primerId && product.is_primer)
        : findCatalogPaintProduct(products, effect.primerName);
      const manufacturer = paintManufacturerFullName(catalog?.manufacturer ?? "");
      const key = `primer|${norm(manufacturer)}|${norm(effect.primerName)}|${norm(group.specSection)}`;
      const finishName = group.product.trim();
      const existing = primerAt.get(key);
      if (existing !== undefined) {
        const row = ordered[existing]!;
        const listed = (row.primerFor ?? "").split(", ").map((name) => norm(name));
        if (finishName && !listed.includes(norm(finishName))) {
          row.primerFor = row.primerFor ? `${row.primerFor}, ${finishName}` : finishName;
        }
        continue;
      }
      primerAt.set(key, ordered.length);
      ordered.push({
        key,
        manufacturer,
        product: effect.primerName.trim(),
        sheen: "Primer",
        specSection: group.specSection,
        marks: [],
        primerFor: finishName,
      });
    }
    pushColorAndTopcoat(ordered, colorAt, topcoatAt, group, products);
  }

  return ordered;
}

/** Packet sections for one schedule product: its finishes, the primer it uses, and its top coat. */
export function paintPackageGroupsForItem(
  item: PaintItem,
  items: PaintItem[],
  specForItem: (item: PaintItem) => string,
  products: PaintProduct[],
): PaintPackageGroup[] {
  const product = item.product.trim();
  if (!product && !item.manufacturer.trim()) return [];
  const spec = specForItem(item).trim().toLowerCase();
  const related = items.filter(
    (row) => row.product.trim().toLowerCase() === product.toLowerCase() && specForItem(row).trim().toLowerCase() === spec,
  );
  return paintPackageGroupsFromSchedule(related.length ? related : [item], specForItem, products);
}

function pushColorAndTopcoat(
  ordered: PaintPackageGroup[],
  colorAt: Map<string, number>,
  topcoatAt: Map<string, number>,
  group: PaintPackageGroup,
  products: PaintProduct[],
): void {
  const catalog = findCatalogPaintProduct(products, group.product, group.manufacturer);
  const itemTopcoatName = group.topcoatNone ? "" : group.topcoatProduct?.trim() ?? "";
  const itemTopcoat = itemTopcoatName && !group.topcoatFromCatalog
    ? findCatalogPaintProduct(products, itemTopcoatName) ?? {
        id: itemTopcoatName,
        product: itemTopcoatName,
        manufacturer: "",
        sheens: group.topcoatSheen ? [group.topcoatSheen] : [],
      }
    : undefined;
  const topcoat = group.topcoatNone
    ? undefined
    : itemTopcoat ?? paintProductTopcoat(catalog, products);
  if (!topcoat) {
    ordered.push(group);
    return;
  }
  if (itemTopcoat) {
    ordered.push(group);
  } else {
    const own = (catalog?.sheens ?? []).map((sheen) => sheen.trim()).filter(Boolean);
    const colorSheen = own[0] ?? "";
    const colorKey = `finish|${norm(group.manufacturer)}|${norm(group.product)}|${norm(colorSheen)}|${norm(group.specSection)}`;
    const colorExisting = colorAt.get(colorKey);
    if (colorExisting !== undefined) {
      ordered[colorExisting]!.marks.push(...group.marks);
    } else {
      colorAt.set(colorKey, ordered.length);
      ordered.push({ ...group, key: colorKey, sheen: colorSheen });
    }
  }
  const chosen = itemTopcoat ? (group.topcoatSheen ?? "").trim() : group.sheen.trim();
  const clearNames = new Set((topcoat.sheens ?? []).map((sheen) => sheen.trim().toLowerCase()));
  const topcoatSheen =
    chosen && chosen.toLowerCase() !== "no sheen" && (chosen.toLowerCase() === "tbd" || clearNames.has(chosen.toLowerCase()))
      ? chosen
      : itemTopcoat && chosen
        ? chosen
        : "TBD";
  const coatKey = `topcoat|${topcoat.id ?? topcoat.product}|${norm(topcoatSheen)}|${norm(group.specSection)}`;
  const coatExisting = topcoatAt.get(coatKey);
  if (coatExisting !== undefined) {
    const row = ordered[coatExisting]!;
    row.marks.push(...group.marks);
    const listed = (row.topcoatFor ?? "").split(", ").map((name) => norm(name));
    if (group.product.trim() && !listed.includes(norm(group.product))) {
      row.topcoatFor = row.topcoatFor ? `${row.topcoatFor}, ${group.product.trim()}` : group.product.trim();
    }
    return;
  }
  topcoatAt.set(coatKey, ordered.length);
  ordered.push({
    key: coatKey,
    manufacturer: paintManufacturerFullName(topcoat.manufacturer),
    product: topcoat.product.trim(),
    sheen: topcoatSheen,
    specSection: group.specSection,
    marks: [...group.marks],
    topcoatFor: group.product.trim(),
  });
}

/** One line for a package section: the primer the schedule prints with this finish. */
export function packageSectionPrimerHint(
  section: SdsSection,
  items: PaintItem[],
  products: PaintProduct[],
  sections: SdsSection[],
): string {
  if (!products.length) return "";
  const productName = section.product.trim();
  if (!productName) return "";
  const key = norm(productName);

  const finishes = items
    .filter((item) => !paintItemIsPlaceholder(item) && item.product.trim())
    .map((item) => ({ item, effect: effectivePaintPrimer(item, products) }))
    .filter(({ effect }) => !effect.isPrimerProduct);

  const asPrimerFor = [
    ...new Set(
      finishes
        .filter(({ effect }) => norm(effect.primerName) === key)
        .map(({ item }) => item.product.trim())
        .filter(Boolean),
    ),
  ];
  if (asPrimerFor.length) {
    const finishes = asPrimerFor.join(", ");
    const where = asPrimerFor.length === 1 ? "that finish" : "those finishes";
    return `Primer for ${finishes}. The schedule prints this directly before ${where}.`;
  }

  const matched = finishes.filter(({ item }) => norm(item.product) === key);
  if (!matched.length) return "";

  const primerNames = [...new Set(matched.map(({ effect }) => effect.primerName.trim()).filter(Boolean))];
  if (matched.every(({ effect }) => effect.selfPriming) && primerNames.length === 0) {
    return "Self-priming. The schedule lists no separate primer.";
  }
  if (!primerNames.length) {
    return matched.some(({ effect }) => effect.missing) ? "No primer on the paint schedule for this finish." : "";
  }

  if (primerNames.length === 1) {
    const name = primerNames[0]!;
    const inPackage = sections.some((row) => row.id !== section.id && norm(row.product) === norm(name));
    const where = inPackage ? " Its sheets sit directly before this finish." : "";
    return `System primer: ${name}. The schedule prints this finish over that primer.${where}`;
  }

  return `System primers: ${primerNames.join(", ")}. The schedule prints each sheen over its primer.`;
}

/** Spec sections actually used by the paint schedule, lead first. */
export function paintScheduleSpecLabel(paint: PaintSubmittalData): string {
  const lead = leadSpecSection(paint).trim();
  const labels: string[] = [];
  const seen = new Set<string>();
  const push = (value: string) => {
    const trimmed = value.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) return;
    seen.add(key);
    labels.push(trimmed);
  };
  for (const item of paint.items) {
    if (paintItemIsPlaceholder(item) || !item.product.trim()) continue;
    push(paintItemSpecSection(item, paint));
  }
  if (!labels.length) push(lead);
  return labels.join("; ");
}

function orderSectionsById(sections: SdsSection[], ids: string[]): SdsSection[] {
  if (!ids.length) return sections;
  const byId = new Map(sections.map((section) => [section.id, section]));
  const ordered: SdsSection[] = [];
  const used = new Set<string>();
  for (const id of ids) {
    const section = byId.get(id);
    if (!section || used.has(id)) continue;
    used.add(id);
    ordered.push(section);
  }
  for (const section of sections) {
    if (!used.has(section.id)) ordered.push(section);
  }
  return ordered;
}

export function snapshotFromPaintSchedule(
  schedule: PaintSystemSchedule | null,
  sections: SdsSection[],
  specSection: string,
): PaintPackageScheduleSnapshot {
  return {
    spec_section: schedule?.specSection || specSection.trim(),
    rows: (schedule?.systems ?? []).map((system) => ({
      labels: system.labels,
      finish: system.finishName,
      manufacturer: system.manufacturer,
      sheen: system.sheen,
      primer_id: system.primerId,
      primer_name: system.primerName,
      self_priming: system.selfPriming,
    })),
    topcoat_print: true,
    section_order: (schedule?.orderedSections ?? sections).map((section) => section.id),
    products: (schedule?.products ?? []).map((product) => ({
      product: product.product,
      use: product.use,
      tds: product.tds,
      sds: product.sds,
      voc: product.voc,
      manufacturer: product.manufacturer,
    })),
    marks: (schedule?.marks ?? []).map((mark) => ({
      label: mark.label,
      color: mark.color,
      location: mark.location,
      product: mark.product,
      manufacturer: mark.manufacturer,
      sheen: mark.sheen,
      primer_name: mark.primerName,
      self_priming: mark.selfPriming,
      missing: mark.missing,
      topcoat: mark.topcoat,
    })),
  };
}

function parseStoredColorMark(part: string): { label: string; color: string; location: string } {
  const dash = part.search(/\s+[—–-]\s+/);
  const head = (dash === -1 ? part : part.slice(0, dash)).trim();
  const location = dash === -1 ? "" : part.slice(dash).replace(/^\s+[—–-]\s+/, "").trim();
  const tokens = head.split(/\s+/).filter(Boolean);
  const first = tokens[0] ?? "";
  if (first && /^[A-Za-z]{1,3}-\d+[A-Za-z]?$/i.test(first)) {
    return { label: first, color: tokens.slice(1).join(" "), location };
  }
  return { label: "", color: head, location };
}

/** Older snapshots stored labels on a product/sheen row. Rebuild one finish-schedule line per label. */
function marksFromLegacyRows(
  snapshot: PaintPackageScheduleSnapshot,
  sections: SdsSection[],
): PaintScheduleMark[] {
  const drafts: MarkDraft[] = [];
  const indexByKey = new Map<string, number>();
  for (const row of snapshot.rows) {
    const labels = row.labels.length ? row.labels : [""];
    for (const label of labels) {
      let color = "";
      let location = "";
      for (const section of sections) {
        if (norm(section.product) !== norm(row.finish)) continue;
        for (const part of section.color.split(";")) {
          const parsed = parseStoredColorMark(part.trim());
          if (!parsed.label || norm(parsed.label) !== norm(label)) continue;
          color = parsed.color;
          location = parsed.location;
          break;
        }
        if (color || location) break;
      }
      const key = [norm(label), norm(color), norm(row.finish), norm(row.manufacturer), norm(row.primer_name), row.self_priming ? "self" : ""].join("|");
      let index = indexByKey.get(key);
      if (index === undefined) {
        index = drafts.length;
        indexByKey.set(key, index);
        drafts.push({
          label,
          color,
          locations: [],
          product: row.finish,
          manufacturer: row.manufacturer,
          sheens: [],
          primerName: row.primer_name,
          selfPriming: row.self_priming,
          missing: !row.primer_name.trim() && !row.self_priming,
          topcoat: "",
        });
      }
      const mark = drafts[index]!;
      if (location && !mark.locations.some((entry) => norm(entry) === norm(location))) mark.locations.push(location);
      if (row.sheen.trim() && !mark.sheens.some((entry) => sheenMatchKey(entry) === sheenMatchKey(row.sheen))) {
        mark.sheens.push(row.sheen.trim());
      }
    }
  }
  return finishScheduleMarks(drafts);
}

/** Rebuild a schedule page from rows saved on a history snapshot. */
export function paintScheduleFromSnapshot(
  snapshot: PaintPackageScheduleSnapshot,
  sections: SdsSection[],
  catalog: PaintProduct[] = [],
): PaintSystemSchedule {
  const orderedSections = orderSectionsById(sections, snapshot.section_order);
  const products = snapshot.products.map((product) => {
      const parsed = scheduleProductBaseName(product.product);
      const vocSheen = parsed.sheen || (product.use.startsWith("Primer") ? "Primer" : "");
      return {
        ...product,
        tds: hasKind(sections, parsed.name, "product_data", parsed.sheen),
        sds: hasKind(sections, parsed.name, "sds", parsed.sheen),
        voc: catalog.length ? productVoc(catalog, parsed.name, product.manufacturer, vocSheen) || product.voc : product.voc,
      };
    });
  return {
    specSection: snapshot.spec_section,
    systems: snapshot.rows.map((row) => ({
      finishName: row.finish,
      primerLine: row.primer_name
        ? `over ${row.primer_name}`
        : row.self_priming
          ? "self-priming"
          : "No primer",
      sheen: row.sheen,
      items: row.labels.join(", "),
      labels: row.labels,
      manufacturer: row.manufacturer,
      primerName: row.primer_name,
      primerId: row.primer_id,
      selfPriming: row.self_priming,
      specSection: snapshot.spec_section,
      topcoatProduct: "",
      topcoatSheen: "",
    })),
    marks: snapshot.marks.length
      ? [...snapshot.marks]
          .map((mark) => ({
            label: mark.label,
            color: mark.color,
            location: mark.location,
            product: mark.product,
            manufacturer: mark.manufacturer,
            sheen: mark.sheen,
            primerName: mark.primer_name,
            selfPriming: mark.self_priming,
            missing: mark.missing,
            topcoat: mark.topcoat ?? "",
          }))
          .sort(
            (a, b) =>
              compareScheduleLabels(a.label, b.label) ||
              a.product.localeCompare(b.product) ||
              a.color.localeCompare(b.color),
          )
      : marksFromLegacyRows(snapshot, sections),
    products,
    orderedSections,
  };
}
