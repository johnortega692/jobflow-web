import {
  effectivePaintPrimer,
  findCatalogPaintProduct,
  paintProductTopcoat,
  sheensForPaintProduct,
  type PaintProduct,
} from "./paintCatalog";
import type { PaintItem, PaintTopcoatType } from "../types/tradeDocuments";

/** Stored topcoat_product when the row explicitly has no top coat. */
export const PAINT_TOPCOAT_NONE = "none";

export type PaintCoatStep = {
  role: "primer" | "finish" | "intermediate" | "topcoat";
  title: string;
  product: string;
  color: string;
  sheen: string;
};

export type PaintTopcoatResolveOptions = {
  /** Issued, locked, and history rows use stored fields only. */
  storedOnly?: boolean;
};

export type EffectivePaintTopcoat = {
  stored: string;
  product: string;
  type: PaintTopcoatType | "";
  sheen: string;
  finishSheen: string;
  source: "blank" | "catalog" | "item" | "none";
  fromCatalog: boolean;
  inCatalog: boolean;
  hasCatalogPair: boolean;
};

export function storedPaintTopcoat(item: Pick<PaintItem, "topcoat_product">): string {
  return item.topcoat_product?.trim() ?? "";
}

export function isPaintTopcoatNone(value: string | undefined): boolean {
  return (value ?? "").trim().toLowerCase() === PAINT_TOPCOAT_NONE;
}

function catalogFinish(item: PaintItem, products: PaintProduct[]): PaintProduct | undefined {
  return findCatalogPaintProduct(products, item.product, item.manufacturer);
}

export function catalogFinishSheen(item: PaintItem, products: PaintProduct[]): string {
  return (catalogFinish(item, products)?.sheens ?? []).map((sheen) => sheen.trim()).find(Boolean) ?? "";
}

function catalogPair(item: PaintItem, products: PaintProduct[]): PaintProduct | undefined {
  return paintProductTopcoat(catalogFinish(item, products), products);
}

function sheenOffered(product: PaintProduct | undefined, sheen: string): boolean {
  const wanted = sheen.trim().toLowerCase();
  if (!wanted) return false;
  return (product?.sheens ?? []).some((option) => option.trim().toLowerCase() === wanted);
}

/** One resolver for the badge, popup, coat order, schedule PDF, packet, transmittal, and history. */
export function effectivePaintTopcoat(
  item: PaintItem,
  products: PaintProduct[],
  options: PaintTopcoatResolveOptions = {},
): EffectivePaintTopcoat {
  const stored = storedPaintTopcoat(item);
  const pair = catalogPair(item, products);
  const hasCatalogPair = Boolean(pair);
  const finishSheen = item.sheen.trim();
  if (isPaintTopcoatNone(stored)) {
    return {
      stored,
      product: "",
      type: "",
      sheen: "",
      finishSheen,
      source: "none",
      fromCatalog: false,
      inCatalog: false,
      hasCatalogPair,
    };
  }
  if (stored) {
    const catalog = findCatalogPaintProduct(products, stored);
    return {
      stored,
      product: stored,
      type: item.topcoat_type === "tinted" ? "tinted" : "clear",
      sheen: item.topcoat_sheen?.trim() ?? "",
      finishSheen,
      source: "item",
      fromCatalog: false,
      inCatalog: Boolean(catalog),
      hasCatalogPair,
    };
  }
  if (!options.storedOnly && pair) {
    return {
      stored,
      product: pair.product.trim(),
      type: "clear",
      sheen: finishSheen,
      finishSheen: catalogFinishSheen(item, products) || finishSheen,
      source: "catalog",
      fromCatalog: true,
      inCatalog: true,
      hasCatalogPair: true,
    };
  }
  return {
    stored,
    product: "",
    type: "",
    sheen: "",
    finishSheen,
    source: "blank",
    fromCatalog: false,
    inCatalog: false,
    hasCatalogPair,
  };
}

export function paintItemHasTopcoat(
  item: PaintItem,
  products: PaintProduct[] = [],
  options: PaintTopcoatResolveOptions = {},
): boolean {
  return Boolean(effectivePaintTopcoat(item, products, options).product);
}

export function paintItemTopcoatType(
  item: PaintItem,
  products: PaintProduct[] = [],
  options: PaintTopcoatResolveOptions = {},
): PaintTopcoatType | "" {
  return effectivePaintTopcoat(item, products, options).type;
}

export function clearPaintItemTopcoat(): Pick<PaintItem, "topcoat_product" | "topcoat_type" | "topcoat_sheen"> {
  return { topcoat_product: "", topcoat_type: "", topcoat_sheen: "" };
}

function primerStep(item: PaintItem, products: PaintProduct[]): PaintCoatStep | null {
  const effect = effectivePaintPrimer(item, products);
  if (effect.isPrimerProduct || !effect.primerName.trim()) return null;
  return {
    role: "primer",
    title: "Primer",
    product: effect.primerName.trim(),
    color: "",
    sheen: "",
  };
}

/** Coat order for the popup and printed schedules. Intermediate is a display label only. */
export function paintItemCoatOrder(
  item: PaintItem,
  products: PaintProduct[],
  options: PaintTopcoatResolveOptions = {},
): PaintCoatStep[] {
  const steps: PaintCoatStep[] = [];
  const primer = primerStep(item, products);
  if (primer) steps.push(primer);
  const finish = item.product.trim();
  const color = item.color.trim();
  const topcoat = effectivePaintTopcoat(item, products, options);
  if (!topcoat.product) {
    if (finish) {
      steps.push({ role: "finish", title: "Finish", product: finish, color, sheen: topcoat.finishSheen });
    }
    return steps;
  }
  if (topcoat.type === "tinted") {
    if (finish) {
      steps.push({ role: "intermediate", title: "Intermediate", product: finish, color: "", sheen: "" });
    }
    steps.push({ role: "topcoat", title: "Top coat", product: topcoat.product, color, sheen: topcoat.sheen });
    return steps;
  }
  if (finish) {
    steps.push({ role: "finish", title: "Finish", product: finish, color, sheen: topcoat.finishSheen });
  }
  steps.push({
    role: "topcoat",
    title: "Clear top coat",
    product: topcoat.product,
    color: "",
    sheen: topcoat.sheen,
  });
  return steps;
}

export function paintItemCoatLine(step: PaintCoatStep): string {
  const detail = [step.color, step.sheen].filter(Boolean).join(", ");
  return detail ? `${step.title}: ${step.product} (${detail})` : `${step.title}: ${step.product}`;
}

/** Product cell text. Clear and no-top-coat rows print the main product. Tinted rows print the top coat. */
export function paintItemPrintedProduct(
  item: PaintItem,
  products: PaintProduct[],
  options: PaintTopcoatResolveOptions = {},
): string {
  const topcoat = effectivePaintTopcoat(item, products, options);
  if (topcoat.type === "tinted" && topcoat.product) return topcoat.product;
  return item.product.trim();
}

/** Final sheen: the top coat's when there is one, otherwise the finish sheen. */
export function paintItemPrintedSheen(
  item: PaintItem,
  products: PaintProduct[] = [],
  options: PaintTopcoatResolveOptions = {},
): string {
  const topcoat = effectivePaintTopcoat(item, products, options);
  if (topcoat.product) return topcoat.sheen.trim() || item.sheen.trim();
  return item.sheen.trim();
}

/** Packet Top coat cell: "Ultra Clear (Satin)", or "Ultra Clear (Satin, tinted)". Blank when there is no top coat. */
export function paintItemTopcoatPrintText(
  item: PaintItem,
  products: PaintProduct[] = [],
  options: PaintTopcoatResolveOptions = {},
): string {
  const topcoat = effectivePaintTopcoat(item, products, options);
  if (!topcoat.product) return "";
  const sheen = topcoat.sheen.trim();
  if (topcoat.type === "tinted") {
    return sheen ? `${topcoat.product} (${sheen}, tinted)` : `${topcoat.product} (tinted)`;
  }
  return sheen ? `${topcoat.product} (${sheen})` : topcoat.product;
}

export function topcoatSheensForProduct(products: PaintProduct[], productName: string, allSheens: string[]): string[] {
  const catalog = findCatalogPaintProduct(products, productName);
  const allowed = (catalog?.sheens ?? []).map((sheen) => sheen.trim()).filter(Boolean);
  if (!allowed.length) return allSheens;
  return allowed;
}

/** Row sheen list. Catalog follow keeps today's clear sheens. An item coat or none uses the finish sheens. */
export function sheensForPaintItem(
  item: PaintItem,
  products: PaintProduct[],
  allSheens: string[],
  options: PaintTopcoatResolveOptions = {},
): string[] {
  const topcoat = effectivePaintTopcoat(item, products, options);
  if (topcoat.fromCatalog) return sheensForPaintProduct(products, item.product, allSheens);
  const finish = catalogFinish(item, products);
  const allowed = (finish?.sheens ?? []).map((sheen) => sheen.trim()).filter(Boolean);
  if (!allowed.length) return allSheens;
  const allowedLower = new Set(allowed.map((sheen) => sheen.toLowerCase()));
  const listed = allSheens.filter((sheen) => allowedLower.has(sheen.trim().toLowerCase()));
  for (const sheen of allowed) {
    if (!listed.some((option) => option.toLowerCase() === sheen.toLowerCase())) listed.push(sheen);
  }
  return listed;
}

export type PaintTopcoatChoice = "catalog" | "none" | { name: string; type?: PaintTopcoatType };

/** Apply a popup top-coat choice, including the sheen moves. Cancel discards the result. */
export function applyPaintTopcoatChoice(
  item: PaintItem,
  products: PaintProduct[],
  choice: PaintTopcoatChoice,
): Pick<PaintItem, "sheen" | "topcoat_product" | "topcoat_type" | "topcoat_sheen"> {
  const current = effectivePaintTopcoat(item, products);
  const finishSheen = catalogFinishSheen(item, products) || item.sheen.trim();
  if (choice === "catalog") {
    const pair = catalogPair(item, products);
    const carried = item.topcoat_sheen?.trim() || item.sheen.trim();
    return {
      sheen: pair && sheenOffered(pair, carried) ? carried : item.sheen,
      topcoat_product: "",
      topcoat_type: "",
      topcoat_sheen: "",
    };
  }
  if (choice === "none") {
    return {
      sheen: current.fromCatalog || current.source === "item" ? finishSheen : item.sheen,
      topcoat_product: current.hasCatalogPair ? PAINT_TOPCOAT_NONE : "",
      topcoat_type: "",
      topcoat_sheen: current.fromCatalog ? item.sheen.trim() : item.topcoat_sheen?.trim() ?? "",
    };
  }
  const name = choice.name.trim();
  const catalog = findCatalogPaintProduct(products, name);
  const carried = current.fromCatalog ? item.sheen.trim() : item.topcoat_sheen?.trim() ?? "";
  return {
    sheen: finishSheen,
    topcoat_product: name,
    topcoat_type: choice.type ?? (item.topcoat_type === "tinted" ? "tinted" : "clear"),
    topcoat_sheen: sheenOffered(catalog, carried) ? carried : "",
  };
}

/** Freeze the effective top coat onto an issued history row. */
export function stampPaintItemTopcoat(item: PaintItem, products: PaintProduct[]): PaintItem {
  const effect = effectivePaintTopcoat(item, products);
  if (!effect.product) {
    return {
      ...item,
      topcoat_product: PAINT_TOPCOAT_NONE,
      topcoat_type: "",
      topcoat_sheen: "",
    };
  }
  return {
    ...item,
    sheen: effect.fromCatalog ? effect.finishSheen || item.sheen : item.sheen,
    topcoat_product: effect.product,
    topcoat_type: effect.type || "clear",
    topcoat_sheen: effect.sheen,
  };
}
