import type { PaintItem } from "../types/tradeDocuments.js";

/** Excel-style column labels: A…Z, AA, AB… */
export function paintRowAutoLabel(index: number): string {
  let n = index + 1;
  let label = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    label = String.fromCharCode(65 + rem) + label;
    n = Math.floor((n - 1) / 26);
  }
  return label;
}

export function applyPaintAutoLabels(items: PaintItem[]): PaintItem[] {
  return items.map((item, index) => ({ ...item, label: paintRowAutoLabel(index) }));
}

/** Auto-label each spec table on its own: A, B, C within that table. */
export function applyPaintAutoLabelsBySpec(
  items: PaintItem[],
  specIndexOf: (item: PaintItem) => number,
  enabledForSpec: (specIndex: number) => boolean,
): PaintItem[] {
  const counters = new Map<number, number>();
  return items.map((item) => {
    const specIndex = specIndexOf(item);
    if (!enabledForSpec(specIndex)) return item;
    const next = counters.get(specIndex) ?? 0;
    counters.set(specIndex, next + 1);
    return { ...item, label: paintRowAutoLabel(next) };
  });
}

/** Empty starter row (auto-label A, no color/product). Label alone does not count. */
export function paintItemIsPlaceholder(item: PaintItem): boolean {
  return (
    !item.color.trim() &&
    !item.product.trim() &&
    !item.sheen.trim() &&
    !item.manufacturer.trim() &&
    !item.previous_color.trim() &&
    !item.floor.trim()
  );
}

export function dropPaintPlaceholders(items: PaintItem[]): PaintItem[] {
  return items.filter((item) => !paintItemIsPlaceholder(item));
}

/** True when labels are empty or already match A, B, C… order (safe to keep auto-label on). */
export function paintItemsSuggestAutoLabel(items: PaintItem[]): boolean {
  if (!items.length) return true;
  return items.every((item, index) => {
    const label = item.label.trim();
    return !label || label === paintRowAutoLabel(index);
  });
}

export function paintItemsReadiness(items: PaintItem[]) {
  const contentItems = items.filter((i) => !paintItemIsPlaceholder(i));
  const rows = contentItems.length ? contentItems : items;
  let missingColor = 0;
  let missingSheen = 0;
  let missingProduct = 0;
  for (const item of rows) {
    if (!item.color.trim()) missingColor += 1;
    if (!item.sheen.trim()) missingSheen += 1;
    if (!item.product.trim()) missingProduct += 1;
  }
  return {
    count: rows.length,
    missingColor,
    missingSheen,
    missingProduct,
    complete: missingColor === 0 && missingSheen === 0 && missingProduct === 0 && rows.length > 0,
    summaryLine:
      rows.length === 0
        ? "0 items"
        : missingColor === 0 && missingSheen === 0 && missingProduct === 0
          ? `${rows.length} item${rows.length === 1 ? "" : "s"} · complete`
          : [
              `${rows.length} item${rows.length === 1 ? "" : "s"}`,
              missingColor ? `${missingColor} missing color` : null,
              missingSheen ? `${missingSheen} missing sheen` : null,
              missingProduct ? `${missingProduct} missing product` : null,
            ]
              .filter(Boolean)
              .join(" · "),
    confirmMessage: [
      missingColor ? `${missingColor} item${missingColor === 1 ? "" : "s"} missing color.` : null,
      missingSheen ? `${missingSheen} item${missingSheen === 1 ? "" : "s"} missing sheen.` : null,
      missingProduct ? `${missingProduct} item${missingProduct === 1 ? "" : "s"} missing product.` : null,
      "Continue?",
    ]
      .filter(Boolean)
      .join(" "),
  };
}

/** Character count for the color column, sized to the longest name in the table. */
export function paintColorColumnCh(colors: string[]): number {
  const longest = colors.reduce((max, color) => Math.max(max, color.trim().length), 0);
  return Math.min(42, Math.max(16, longest + 1));
}
