import { useEffect, useMemo, useRef, useState } from "react";
import {
  extractProductName,
  formatSheenSelection,
  manufacturerForProduct,
  parseSheenSelection,
  sheensForPaintProduct,
  type PaintProduct,
} from "../../lib/paintCatalog";
import { paintRowAutoLabel } from "../../lib/paintItemLabels";
import type { PaintItem } from "../../types/tradeDocuments";
import { emptyPaintItem } from "../../types/tradeDocuments";
import { PaintProductSelect, PaintSheenSelect } from "./PaintFieldSelects";

const MAX_COUNT = 50;
const DEFAULT_PREFIX = "P-";

type Props = {
  products: PaintProduct[];
  sheenOptions: string[];
  autoLabel: boolean;
  /** Next A/B/C index when auto-label is on (usually current item count). */
  nextAutoLabelIndex: number;
  existingLabels?: string[];
  /** Labels already on the spec table that opened this popup. */
  sectionLabels?: string[];
  /** Spec section these rows will be added to. */
  sectionLabel?: string;
  onAdd: (items: PaintItem[], opts: { turnOffAutoLabel: boolean }) => void;
  onClose: () => void;
};

type PrefixMatch = { value: number; width: number };

export function paintBulkPrefixMatch(label: string, prefix: string): PrefixMatch | null {
  const text = label.trim();
  if (!prefix) {
    const digits = text.match(/^(\d+)$/);
    if (!digits) return null;
    return { value: Number.parseInt(digits[1]!, 10), width: digits[1]!.length };
  }
  if (text.length <= prefix.length) return null;
  if (text.slice(0, prefix.length).toLowerCase() !== prefix.toLowerCase()) return null;
  const rest = text.slice(prefix.length);
  if (!/^\d+$/.test(rest)) return null;
  return { value: Number.parseInt(rest, 10), width: rest.length };
}

/** Keep leading zeros only when an existing label with this prefix already uses them. */
export function paintBulkPadWidth(labels: string[], prefix: string): number {
  let width = 0;
  for (const label of labels) {
    const match = paintBulkPrefixMatch(label, prefix);
    if (!match) continue;
    if (match.width > String(match.value).length) width = Math.max(width, match.width);
  }
  return width;
}

export function formatPaintBulkLabel(prefix: string, value: number, padWidth: number): string {
  const digits = padWidth > 0 ? String(value).padStart(padWidth, "0") : String(value);
  return `${prefix}${digits}`;
}

/** Prefix already used by numbered labels such as PT-1 or P-01. */
export function inferPaintBulkPrefix(labels: string[]): string | null {
  const counts = new Map<string, number>();
  for (const label of labels) {
    const match = label.trim().match(/^(.*\D)(\d+)$/);
    if (!match?.[1]) continue;
    const prefix = match[1];
    counts.set(prefix, (counts.get(prefix) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [prefix, count] of counts) {
    if (count > bestCount) {
      best = prefix;
      bestCount = count;
    }
  }
  return best;
}

export function nextPaintBulkStart(labels: string[], prefix: string): number {
  let highest = 0;
  for (const label of labels) {
    const match = paintBulkPrefixMatch(label, prefix);
    if (match && match.value > highest) highest = match.value;
  }
  return highest + 1;
}

export function paintBulkPreviewText(labels: string[]): string {
  if (labels.length <= 8) return labels.join(", ");
  return `${labels.slice(0, 5).join(", ")}, …, ${labels[labels.length - 1]}`;
}

function parseWholeNumber(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  return Number.parseInt(text, 10);
}

export function PaintBulkAddModal({
  products,
  sheenOptions,
  autoLabel,
  nextAutoLabelIndex,
  existingLabels = [],
  sectionLabels = [],
  sectionLabel,
  onAdd,
  onClose,
}: Props) {
  const countRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const initialPrefix = inferPaintBulkPrefix(sectionLabels) ?? inferPaintBulkPrefix(existingLabels) ?? DEFAULT_PREFIX;
  const [count, setCount] = useState("5");
  const [prefix, setPrefix] = useState(initialPrefix);
  const [startAt, setStartAt] = useState(() => String(nextPaintBulkStart(existingLabels, initialPrefix)));
  const [startEdited, setStartEdited] = useState(false);
  const [productDisplay, setProductDisplay] = useState("");
  const [productName, setProductName] = useState("");
  const [sheen, setSheen] = useState("");
  const productSheens = useMemo(
    () => sheensForPaintProduct(products, productName, sheenOptions),
    [productName, products, sheenOptions],
  );
  const padWidth = useMemo(() => paintBulkPadWidth(existingLabels, prefix.trim()), [existingLabels, prefix]);

  const parsedCount = parseWholeNumber(count);
  const parsedStart = parseWholeNumber(startAt);
  const countValid = parsedCount != null && parsedCount >= 1 && parsedCount <= MAX_COUNT;
  const startValid = parsedStart != null && parsedStart >= 1;

  const labels = useMemo(() => {
    if (!countValid || !startValid || parsedCount == null || parsedStart == null) return [];
    const usePrefix = prefix.trim().length > 0;
    return Array.from({ length: parsedCount }, (_, index) => {
      if (usePrefix) return formatPaintBulkLabel(prefix, parsedStart + index, padWidth);
      if (autoLabel) return paintRowAutoLabel(nextAutoLabelIndex + index);
      return formatPaintBulkLabel("", parsedStart + index, padWidth);
    });
  }, [autoLabel, countValid, nextAutoLabelIndex, padWidth, parsedCount, parsedStart, prefix, startValid]);

  const conflict = useMemo(() => {
    if (!labels.length) return null;
    const used = new Set(existingLabels.map((label) => label.trim().toLowerCase()).filter(Boolean));
    const hit = labels.find((label) => used.has(label.toLowerCase()));
    if (!hit) return null;
    const open = nextPaintBulkStart(existingLabels, prefix.trim());
    return `${hit} is already used. Next open number is ${open}.`;
  }, [existingLabels, labels, prefix]);

  const message = !countValid
    ? "Enter a whole number from 1 to 50."
    : !startValid
      ? "Enter a whole start number."
      : conflict;

  useEffect(() => {
    countRef.current?.focus();
    countRef.current?.select();
  }, []);

  function submit() {
    if (submittingRef.current) return;
    if (message || !labels.length) return;
    submittingRef.current = true;
    const name = productName || extractProductName(productDisplay);
    const mfr = name ? manufacturerForProduct(products, name) : "";
    const usePrefix = prefix.trim().length > 0;
    const items: PaintItem[] = labels.map((label) => ({
      ...emptyPaintItem(),
      label,
      manufacturer: mfr,
      product: name,
      sheen: sheen.trim(),
    }));
    onAdd(items, { turnOffAutoLabel: usePrefix });
    onClose();
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal card paint-bulk-items"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bulk-add-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            onClose();
            return;
          }
          if (e.key !== "Enter") return;
          const target = e.target as HTMLElement;
          if (target.closest(".paint-product-select-menu, .paint-sheen-select-menu")) return;
          e.preventDefault();
          submit();
        }}
      >
        <div className="paint-bulk-items-head">
          <div>
            <h3 id="bulk-add-title">Add multiple items</h3>
            {sectionLabel ? <p className="paint-bulk-items-section">{sectionLabel}</p> : null}
          </div>
          <button type="button" className="paint-bulk-items-close" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="paint-bulk-items-body">
          <div className="paint-bulk-items-row">
            <label>
              How many
              <input
                ref={countRef}
                type="text"
                inputMode="numeric"
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
            </label>
            <label>
              Label prefix
              <input
                value={prefix}
                onChange={(e) => {
                  const next = e.target.value;
                  setPrefix(next);
                  if (!startEdited) setStartAt(String(nextPaintBulkStart(existingLabels, next.trim())));
                }}
              />
            </label>
            <label>
              Start at
              <input
                type="text"
                inputMode="numeric"
                value={startAt}
                onChange={(e) => {
                  setStartEdited(true);
                  setStartAt(e.target.value);
                }}
              />
            </label>
          </div>

          <div className="paint-bulk-items-row paint-bulk-items-row--product">
            <label>
              Product for all (optional)
              <PaintProductSelect
                value={productDisplay}
                products={products}
                emptyLabel="Choose later"
                onChange={(name, _mfr, display) => {
                  setProductName(name);
                  setProductDisplay(display);
                  setSheen((current) => {
                    const nextOptions = sheensForPaintProduct(products, name, sheenOptions);
                    return formatSheenSelection(
                      parseSheenSelection(current, nextOptions).filter((sheen) =>
                        nextOptions.some((option) => option.toLowerCase() === sheen.toLowerCase()),
                      ),
                    );
                  });
                }}
              />
            </label>
            <label>
              Sheen (optional)
              <PaintSheenSelect value={sheen} options={productSheens} emptyLabel="Choose later" onChange={setSheen} />
            </label>
          </div>

          <div className="paint-bulk-items-preview">
            <span className="paint-bulk-items-preview-label">Labels to add</span>
            <p>{labels.length ? paintBulkPreviewText(labels) : "—"}</p>
          </div>

          {message ? (
            <p className="paint-bulk-items-error" role="alert">
              {message}
            </p>
          ) : null}
        </div>

        <div className="paint-bulk-items-foot">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={submit}>
            {!countValid
              ? "Add items"
              : parsedCount === 1
                ? "Add 1 item"
                : `Add ${parsedCount} items`}
          </button>
        </div>
      </div>
    </div>
  );
}
