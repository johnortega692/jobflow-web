import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import {
  abbreviateVendorKey,
  formatSheenSelection,
  getProductDisplay,
  isStandardColorSystem,
  paintItemPrimerView,
  paintPrimers,
  parseSheenSelection,
  primerOverrideAfterProductChange,
  searchPaintColors,
  findCatalogPaintProduct,
  shouldSkipColorLookup,
  type PaintColorMatch,
  type PaintColorsDb,
  type PaintProduct,
} from "../../lib/paintCatalog";
import {
  nextPaintRevisionChange,
  PAINT_PRIMER_OVERRIDE_NONE,
  type PaintItem,
  type PaintRevisionChange,
} from "../../types/tradeDocuments";
import { paintItemProductVendor } from "../../lib/paintPackageLink";
import {
  applyPaintTopcoatChoice,
  effectivePaintTopcoat,
  isPaintTopcoatNone,
  paintItemCoatLine,
  paintItemCoatOrder,
  paintItemHasTopcoat,
  sheensForPaintItem,
  storedPaintTopcoat,
  topcoatSheensForProduct,
} from "../../lib/paintItemCoats";
import { ProductPicker, type ProductPickerOption } from "../settings/ProductPicker";
import { ColorLookupModal } from "./ColorLookupModal";
import { PaintProductSelect, PaintSheenSelect } from "./PaintFieldSelects";

const PAINT_ITEM_NOTE_DEFAULT =
  "Sample is for color only. Clear sheen (Flat/Satin/Gloss) to be selected by Architect.";

type Props = {
  item: PaintItem;
  index: number;
  total: number;
  products: PaintProduct[];
  /** Full catalog, including products hidden from the finish dropdown. Primer lookup uses this. */
  catalogProducts?: PaintProduct[];
  sheenOptions: string[];
  colors: PaintColorsDb | null;
  showPreviousColor: boolean;
  showFloor: boolean;
  revisionChange?: PaintRevisionChange | null;
  autoLabel: boolean;
  locked?: boolean;
  dragging: boolean;
  dragOver: boolean;
  onChange: (patch: Partial<PaintItem>) => void;
  onIncludeInPacket?: () => void;
  inPacket?: boolean;
  onAddToTransmittal?: () => void;
  transmittalDisabled?: boolean;
  onRemove: () => void;
  onDuplicate?: () => void;
  onDragStart: () => void;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
};

function PaintRowMenu({
  index,
  total,
  tracked,
  noted,
  pdfHidden,
  inPacket,
  packetDisabled,
  onTrack,
  onNote,
  onPdfHidden,
  onIncludeInPacket,
  onAddToTransmittal,
  transmittalDisabled,
  onDuplicate,
  onRemove,
}: {
  index: number;
  total: number;
  tracked: boolean;
  noted: boolean;
  pdfHidden: boolean;
  inPacket: boolean;
  packetDisabled: boolean;
  onTrack: () => void;
  onNote: () => void;
  onPdfHidden: () => void;
  onIncludeInPacket?: () => void;
  onAddToTransmittal?: () => void;
  transmittalDisabled?: boolean;
  onDuplicate?: () => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const place = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 210;
    const height =
      56 +
      72 +
      24 +
      36 +
      (onIncludeInPacket ? 36 : 0) +
      (onAddToTransmittal ? 36 : 0) +
      (onDuplicate ? 36 : 0) +
      36;
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    const below = rect.bottom + 6;
    const top = below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 6) : below;
    setPos({ top, left });
  }, [onDuplicate, onIncludeInPacket, onAddToTransmittal]);

  useEffect(() => {
    if (!open) return;
    place();
    function onPointer(event: MouseEvent) {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function close() {
      setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open, place]);

  return (
    <div className="paint-row-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="paint-row-more"
        aria-label={`More actions for row ${index + 1}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          if (open) {
            setOpen(false);
            return;
          }
          place();
          setOpen(true);
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <circle cx="12" cy="5" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="12" cy="19" r="1.7" />
        </svg>
      </button>
      {open && pos ? createPortal(
        <div ref={menuRef} className="paint-row-menu-pop" role="menu" style={{ top: pos.top, left: pos.left }}>
          <div className="paint-row-menu-heading">This submittal</div>
          <button
            type="button"
            role="menuitemcheckbox"
            className="paint-row-menu-toggle"
            aria-checked={!pdfHidden}
            title={
              pdfHidden
                ? "Hidden from the downloaded PDF. Click to show it."
                : "Shown on the downloaded PDF. Click to hide it."
            }
            aria-label={
              pdfHidden
                ? `Show row ${index + 1} on the PDF`
                : `Hide row ${index + 1} from the PDF`
            }
            onClick={() => onPdfHidden()}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
              <path d="M14 3v6h6" />
              <path d="M8 13h3" />
              <path d="M8 17h8" />
            </svg>
            Include in PDF
            <span className={`paint-row-menu-switch${pdfHidden ? "" : " is-on"}`} aria-hidden>
              <span className="paint-row-menu-switch-knob" />
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            className={noted ? "is-on" : undefined}
            aria-pressed={noted}
            title={noted ? "Color note is shown under this color. Click to hide it." : "Show a color note under this color."}
            onClick={() => {
              setOpen(false);
              onNote();
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
              <path d="M14 3v6h6" />
              <path d="M8 13h8" />
              <path d="M8 17h5" />
            </svg>
            Color note
            {noted ? (
              <svg className="paint-row-menu-trail" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
                <path d="m5 12 5 5L20 7" />
              </svg>
            ) : null}
          </button>
          <div className="paint-row-menu-rule" role="separator" />
          <div className="paint-row-menu-heading">Send to</div>
          {onIncludeInPacket ? (
            <button
              type="button"
              role="menuitem"
              className={inPacket ? "is-on" : undefined}
              aria-pressed={inPacket}
              disabled={packetDisabled}
              title={
                packetDisabled
                  ? "Choose a product on this row first."
                  : inPacket
                    ? "This product is in the packet. Click to refresh its colors, primer, and top coat."
                    : "Add this product, its primer, and its top coat to the paint packet."
              }
              onClick={() => {
                setOpen(false);
                onIncludeInPacket();
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <path d="M12 18v-6" />
                <path d="M9 15h6" />
              </svg>
              Paint packet
              {inPacket ? (
                <svg className="paint-row-menu-trail" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
                  <path d="M21 12a9 9 0 1 1-2.6-6.3" />
                  <path d="M21 3v6h-6" />
                </svg>
              ) : null}
            </button>
          ) : null}
          {onAddToTransmittal ? (
            <button
              type="button"
              role="menuitem"
              disabled={transmittalDisabled}
              title={
                transmittalDisabled
                  ? "Add a color or product on this row first."
                  : "Add this paint color to the current transmittal."
              }
              onClick={() => {
                setOpen(false);
                onAddToTransmittal();
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M22 2L11 13" />
                <path d="M22 2l-7 20-4-9-9-4 20-7z" />
              </svg>
              Transmittal
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className={tracked ? "is-on" : undefined}
            aria-pressed={tracked}
            title={
              tracked
                ? "On Material Tracker under Paint → Special orders. Click to remove it."
                : "Add this finish to Material Tracker as a special order."
            }
            onClick={() => {
              setOpen(false);
              onTrack();
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" />
              <circle cx="12" cy="10" r="2.2" />
            </svg>
            Special order tracker
            {tracked ? (
              <svg className="paint-row-menu-trail" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
                <path d="m5 12 5 5L20 7" />
              </svg>
            ) : null}
          </button>
          <div className="paint-row-menu-rule" role="separator" />
          {onDuplicate ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onDuplicate();
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <rect x="8" y="8" width="12" height="12" rx="2" />
                <path d="M4 16V6a2 2 0 0 1 2-2h10" />
              </svg>
              Duplicate row
            </button>
          ) : null}
          <button
            type="button"
            role="menuitem"
            className="paint-row-menu-delete"
            disabled={total <= 1}
            onClick={() => {
              setOpen(false);
              onRemove();
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M3 6h18" />
              <path d="M8 6V4h8v2" />
              <path d="M19 6l-1 14H6L5 6" />
              <path d="M10 11v6" />
              <path d="M14 11v6" />
            </svg>
            Delete row
          </button>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        fill="currentColor"
        d="M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85zm-5.242 1.106a5 5 0 1 1 0-10 5 5 0 0 1 0 10z"
      />
    </svg>
  );
}

type SystemBadgeState = "used" | "changed" | "none";

function catalogPickerVendor(product: PaintProduct): string {
  return product.category?.trim() || product.manufacturer.trim();
}

function uniquePickerOptions(
  products: PaintProduct[],
  include: (product: PaintProduct) => boolean,
  selectedId = "",
): ProductPickerOption[] {
  const seen = new Set<string>();
  const options: ProductPickerOption[] = [];
  for (const product of products) {
    const id = product.id?.trim() ?? "";
    if (!id || seen.has(id) || !include(product)) continue;
    seen.add(id);
    options.push({ id, name: product.product.trim(), vendor: catalogPickerVendor(product) });
  }
  const selected = selectedId.trim();
  if (selected && !seen.has(selected)) {
    const product = products.find((row) => row.id === selected);
    if (product) options.push({ id: selected, name: product.product.trim(), vendor: catalogPickerVendor(product) });
  }
  return options;
}

function primerBadgeState(primer: ReturnType<typeof paintItemPrimerView>): SystemBadgeState {
  if (!primer.show) return "none";
  if (primer.tag === "override" && primer.selectValue !== PAINT_PRIMER_OVERRIDE_NONE) return "changed";
  if (primer.tag === "paired") return "used";
  return "none";
}

function systemTooltip(
  primer: ReturnType<typeof paintItemPrimerView>,
  topcoatName: string,
): string {
  const primerName = primer.selectValue === PAINT_PRIMER_OVERRIDE_NONE
    ? "None (self-priming)"
    : primer.selectValue
      ? (primer.primers.find((option) => option.id === primer.selectValue)?.name ?? primer.firstLabel)
      : primer.firstLabel;
  const primerPart = !primer.show
    ? "Primer: none"
    : primer.tag === "paired"
      ? `Primer: ${primerName}`
      : primer.tag === "override" && primer.selectValue !== PAINT_PRIMER_OVERRIDE_NONE
        ? `Primer: ${primerName}`
        : "Primer: none";
  const topcoatPart = topcoatName ? `Top coat: ${topcoatName}` : "Top coat: none";
  return `${primerPart} / ${topcoatPart}`;
}

type CoatDraft = {
  primerOverrideId: string | null;
  topcoatProduct: string;
  topcoatType: "clear" | "tinted";
  topcoatSheen: string;
  rowSheen: string;
};

function draftFromItem(item: PaintItem): CoatDraft {
  return {
    primerOverrideId: item.primer_override_id ?? null,
    topcoatProduct: storedPaintTopcoat(item),
    topcoatType: item.topcoat_type === "tinted" ? "tinted" : "clear",
    topcoatSheen: item.topcoat_sheen?.trim() ?? "",
    rowSheen: item.sheen.trim(),
  };
}

function itemFromDraft(item: PaintItem, draft: CoatDraft): PaintItem {
  const stored = draft.topcoatProduct.trim();
  return {
    ...item,
    sheen: draft.rowSheen,
    primer_override_id: draft.primerOverrideId,
    topcoat_product: stored,
    topcoat_type: stored && !isPaintTopcoatNone(stored) ? draft.topcoatType : "",
    topcoat_sheen: draft.topcoatSheen,
  };
}

function PaintSystemField({
  item,
  products,
  sheenOptions,
  index,
  locked,
  onChange,
}: {
  item: PaintItem;
  products: PaintProduct[];
  sheenOptions: string[];
  index: number;
  locked: boolean;
  onChange: (patch: Partial<PaintItem>) => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CoatDraft>(() => draftFromItem(item));
  const preview = useMemo(() => itemFromDraft(item, draft), [draft, item]);
  const draftTopcoat = useMemo(
    () => effectivePaintTopcoat(preview, products, { storedOnly: locked }),
    [locked, preview, products],
  );
  const primer = useMemo(() => paintItemPrimerView(preview, products), [preview, products]);
  const savedPrimer = useMemo(() => paintItemPrimerView(item, products), [item, products]);
  const catalog = useMemo(
    () => findCatalogPaintProduct(products, item.product, item.manufacturer),
    [item.manufacturer, item.product, products],
  );
  const resolve = { storedOnly: locked };
  const savedTopcoat = useMemo(
    () => effectivePaintTopcoat(item, products, resolve),
    [item, locked, products],
  );
  const tooltip = systemTooltip(savedPrimer, savedTopcoat.product);
  const primerState = savedPrimer.show ? primerBadgeState(savedPrimer) : "none";
  const topcoatState: SystemBadgeState = paintItemHasTopcoat(item, products, resolve) ? "used" : "none";
  const pairedPrimerId =
    catalog?.paired_primer_id && paintPrimers(products).some((row) => row.id === catalog.paired_primer_id)
      ? catalog.paired_primer_id
      : "";
  const primerValue =
    primer.selectValue === PAINT_PRIMER_OVERRIDE_NONE
      ? PAINT_PRIMER_OVERRIDE_NONE
      : primer.selectValue || pairedPrimerId;
  const ownVendor = catalog ? catalogPickerVendor(catalog) : item.manufacturer.trim();
  const primerOptions = useMemo(() => {
    const options = uniquePickerOptions(products, (product) => Boolean(product.is_primer), primerValue);
    options.push({ id: PAINT_PRIMER_OVERRIDE_NONE, name: "None (self-priming)", vendor: "" });
    return options;
  }, [primerValue, products]);
  const displayedTopcoatName = draftTopcoat.product;
  const topcoatProduct = products.find((product) => product.product.trim() === displayedTopcoatName);
  const topcoatOptions = useMemo(() => {
    const options = uniquePickerOptions(products, (product) => product.id !== catalog?.id, topcoatProduct?.id ?? "");
    const saved = storedPaintTopcoat(preview);
    const savedMissing = Boolean(saved && !isPaintTopcoatNone(saved) && !products.some((product) => product.product.trim() === saved));
    if (savedMissing) {
      options.unshift({ id: "__saved_topcoat__", name: saved, vendor: "" });
    }
    return savedMissing ? options : [{ id: "__no_topcoat__", name: "No top coat", vendor: ownVendor }, ...options];
  }, [catalog?.id, ownVendor, preview, products, topcoatProduct?.id]);
  const topcoatSheens = useMemo(
    () => (displayedTopcoatName ? topcoatSheensForProduct(products, displayedTopcoatName, sheenOptions) : []),
    [displayedTopcoatName, products, sheenOptions],
  );
  const coatOrder = useMemo(
    () => paintItemCoatOrder(preview, products, { storedOnly: locked }),
    [locked, preview, products],
  );
  const topcoatChip = draftTopcoat.fromCatalog
    ? "From catalog"
    : draftTopcoat.source === "item" && !draftTopcoat.inCatalog
      ? "Not in catalog"
      : "";
  const catalogPairId = catalog?.paired_topcoat_id ?? "";
  const topcoatPickerValue = !displayedTopcoatName
    ? "__no_topcoat__"
    : topcoatProduct?.id ?? (draftTopcoat.inCatalog ? "" : "__saved_topcoat__");
  const title = `${item.label.trim() || `Row ${index + 1}`} primer and top coat`;
  const subtitle = [item.product.trim(), item.color.trim()].filter(Boolean).join(", ");
  const chip =
    primer.tag === "paired" ? "Paired" : primer.tag === "override" ? "Override" : primer.tag === "missing" ? "None set" : "";

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }, []);

  function openPopup() {
    setDraft(draftFromItem(item));
    setOpen(true);
  }

  function applyAndClose() {
    if (!locked) {
      const next = itemFromDraft(item, draft);
      onChange({
        primer_override_id: next.primer_override_id ?? null,
        topcoat_product: next.topcoat_product ?? "",
        topcoat_type: next.topcoat_product && !isPaintTopcoatNone(next.topcoat_product) ? next.topcoat_type ?? "" : "",
        topcoat_sheen: next.topcoat_product && !isPaintTopcoatNone(next.topcoat_product) ? next.topcoat_sheen ?? "" : "",
        sheen: next.sheen,
      });
    }
    close(true);
  }

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      popupRef.current?.querySelector<HTMLElement>("button, [href], input, select, textarea")?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: globalThis.KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (document.querySelector(".product-picker-panel")) return;
      event.preventDefault();
      close(true);
    }
    function onTab(event: globalThis.KeyboardEvent) {
      if (event.key !== "Tab" || !popupRef.current) return;
      if (document.querySelector(".product-picker-panel")) return;
      const nodes = [...popupRef.current.querySelectorAll<HTMLElement>("button, [href], input, select, textarea")].filter(
        (node) => !node.hasAttribute("disabled") && node.tabIndex !== -1,
      );
      if (!nodes.length) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("keydown", onTab);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("keydown", onTab);
    };
  }, [close, open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="paint-system-btn"
        aria-label={tooltip}
        title={tooltip}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close(true) : openPopup())}
      >
        <span className={`paint-system-badge paint-system-badge--${primerState}`} aria-hidden="true">
          P
        </span>
        <span className={`paint-system-badge paint-system-badge--${topcoatState}`} aria-hidden="true">
          T
        </span>
      </button>
      {open
        ? createPortal(
            <div
              className="modal-backdrop"
              role="presentation"
              onClick={() => {
                if (document.querySelector(".product-picker-panel")) return;
                close(true);
              }}
            >
            <div
              ref={popupRef}
              className="modal card stack paint-system-popup"
              role="dialog"
              aria-modal="true"
              aria-labelledby={`paint-system-title-${index}`}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="paint-system-popup-head">
                <div>
                  <h3 id={`paint-system-title-${index}`} className="paint-system-popup-title">{title}</h3>
                  {subtitle ? <p className="paint-system-popup-subtitle">{subtitle}</p> : null}
                </div>
                <button type="button" className="btn btn-ghost btn-small" aria-label="Close" onClick={() => close(true)}>
                  ×
                </button>
              </div>
              {primer.show ? (
                <div className="paint-system-popup-field">
                  <span>Primer</span>
                  <div className="paint-system-popup-primer">
                    <ProductPicker
                      options={primerOptions}
                      value={primerValue}
                      ownVendor={ownVendor}
                      label={`Primer row ${index + 1}`}
                      emptyLabel={primer.firstLabel}
                      disabled={locked}
                      onChange={(value) => {
                        setDraft((current) => ({
                          ...current,
                          primerOverrideId: !value || value === pairedPrimerId ? null : value,
                        }));
                      }}
                    />
                    {chip ? <span className={`paint-primer-tag paint-primer-tag--${primer.tag}`}>{chip}</span> : null}
                  </div>
                </div>
              ) : null}
              <div className="paint-system-popup-field">
                <span>Top coat</span>
                <div className="paint-system-popup-primer">
                <ProductPicker
                  options={topcoatOptions}
                  value={topcoatPickerValue}
                  ownVendor={ownVendor}
                  label={`Top coat row ${index + 1}`}
                  emptyLabel="No top coat"
                  disabled={locked}
                  onChange={(id) => {
                    setDraft((current) => {
                      const currentItem = itemFromDraft(item, current);
                      if (id === "__no_topcoat__" || !id) {
                        const next = applyPaintTopcoatChoice(currentItem, products, "none");
                        return { ...current, ...next, topcoatType: "clear", rowSheen: next.sheen };
                      }
                      if (id === catalogPairId) {
                        const next = applyPaintTopcoatChoice(currentItem, products, "catalog");
                        return { ...current, ...next, topcoatType: "clear", rowSheen: next.sheen };
                      }
                      const product = products.find((row) => row.id === id);
                      const name = product?.product.trim() ?? displayedTopcoatName;
                      const next = applyPaintTopcoatChoice(currentItem, products, { name, type: current.topcoatType });
                      return { ...current, ...next, rowSheen: next.sheen, topcoatType: next.topcoat_type === "tinted" ? "tinted" : "clear" };
                    });
                  }}
                />
                {topcoatChip ? <span className="paint-primer-tag paint-primer-tag--paired">{topcoatChip}</span> : null}
                </div>
              </div>
              {displayedTopcoatName ? (
                <>
                  <div className="paint-system-popup-field">
                    <span>Type</span>
                    <div className="paint-system-type" role="group" aria-label="Top coat type">
                      <button
                        type="button"
                        className={`paint-toggle-btn${draftTopcoat.type !== "tinted" ? " is-on" : ""}`}
                        aria-pressed={draftTopcoat.type !== "tinted"}
                        disabled={locked}
                        onClick={() =>
                          setDraft((current) => {
                            if (draftTopcoat.fromCatalog) return { ...current, topcoatType: "clear" };
                            return { ...current, topcoatType: "clear", topcoatProduct: displayedTopcoatName };
                          })
                        }
                      >
                        Clear
                      </button>
                      <button
                        type="button"
                        className={`paint-toggle-btn${draftTopcoat.type === "tinted" ? " is-on" : ""}`}
                        aria-pressed={draftTopcoat.type === "tinted"}
                        disabled={locked}
                        onClick={() =>
                          setDraft((current) => {
                            const currentItem = itemFromDraft(item, current);
                            if (!draftTopcoat.fromCatalog) return { ...current, topcoatType: "tinted" };
                            const next = applyPaintTopcoatChoice(currentItem, products, {
                              name: displayedTopcoatName,
                              type: "tinted",
                            });
                            return {
                              ...current,
                              ...next,
                              rowSheen: next.sheen,
                              topcoatType: "tinted",
                            };
                          })
                        }
                      >
                        Tinted
                      </button>
                    </div>
                    <p className="paint-system-popup-help">
                      {draftTopcoat.type === "tinted"
                        ? "Top coat takes the color. Main product becomes the intermediate."
                        : "Color stays on the main product."}
                    </p>
                  </div>
                  <label className="paint-system-popup-field">
                    <span>Top coat sheen</span>
                    <select
                      className="paint-field-select"
                      value={draftTopcoat.fromCatalog ? draft.rowSheen : draft.topcoatSheen}
                      disabled={locked}
                      aria-label={`Top coat sheen row ${index + 1}`}
                      onChange={(event) =>
                        setDraft((current) =>
                          draftTopcoat.fromCatalog
                            ? { ...current, rowSheen: event.target.value }
                            : { ...current, topcoatSheen: event.target.value },
                        )
                      }
                    >
                      <option value="">Select sheen</option>
                      {topcoatSheens.map((sheen) => (
                        <option key={sheen} value={sheen}>
                          {sheen}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : null}
              <div className="paint-system-popup-order">
                <span>Coat order on submittal</span>
                <ol>
                  {coatOrder.map((step) => (
                    <li key={`${step.role}-${step.product}`}>{paintItemCoatLine(step)}</li>
                  ))}
                </ol>
              </div>
              <div className="paint-system-popup-actions">
                {draftTopcoat.hasCatalogPair && storedPaintTopcoat(preview) && !locked ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() =>
                      setDraft((current) => {
                        const next = applyPaintTopcoatChoice(itemFromDraft(item, current), products, "catalog");
                        return { ...current, ...next, topcoatType: "clear", rowSheen: next.sheen };
                      })
                    }
                  >
                    Use catalog top coat
                  </button>
                ) : null}
                {primer.show && Boolean((draft.primerOverrideId ?? "").trim()) && !locked ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => setDraft((current) => ({ ...current, primerOverrideId: null }))}
                  >
                    Reset to paired
                  </button>
                ) : null}
                <button type="button" className="btn btn-secondary btn-small" onClick={() => close(true)}>
                  Cancel
                </button>
                <button type="button" className="btn btn-primary btn-small" onClick={applyAndClose} disabled={locked}>
                  Done
                </button>
              </div>
            </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export function PaintItemRow({
  item,
  index,
  products,
  catalogProducts,
  sheenOptions,
  colors,
  showPreviousColor,
  showFloor,
  revisionChange = null,
  autoLabel,
  locked = false,
  dragging,
  dragOver,
  onChange,
  onIncludeInPacket,
  inPacket = false,
  onAddToTransmittal,
  transmittalDisabled = false,
  onRemove,
  onDuplicate,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  total,
}: Props) {
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupMatches, setLookupMatches] = useState<PaintColorMatch[]>([]);
  const productDisplay = item.product ? getProductDisplay(products, item.product) : "";

  const runColorLookup = useCallback(() => {
    if (!colors) return;
    const q = item.color.trim();
    if (!q) return;
    const matches = searchPaintColors(colors, q);
    setLookupQuery(q);
    setLookupMatches(matches);
    setLookupOpen(true);
  }, [colors, item.color]);

  function onColorKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === "Tab") {
      if (!shouldSkipColorLookup(item.color)) {
        e.preventDefault();
        runColorLookup();
      }
    }
  }

  function onLookupSelect(display: string, vendor: string, hex?: string) {
    const manufacturer = isStandardColorSystem(vendor)
      ? null
      : paintItemProductVendor(
          { product: item.product, manufacturer: abbreviateVendorKey(vendor) },
          catalogProducts ?? products,
        );
    onChange({
      color: display,
      color_hex: hex || "",
      ...(manufacturer ? { manufacturer } : {}),
    });
    setLookupOpen(false);
    setLookupMatches([]);
  }

  const missingColor = !item.color.trim();
  const missingSheen = !item.sheen.trim();
  const productSheens = useMemo(
    () => sheensForPaintItem(item, catalogProducts?.length ? catalogProducts : products, sheenOptions, { storedOnly: locked }),
    [catalogProducts, item, locked, products, sheenOptions],
  );
  const noteOn = item.show_note === true;
  const noteSeeded = useRef(false);
  useEffect(() => {
    if (!noteOn || noteSeeded.current) return;
    noteSeeded.current = true;
    if ((item.note ?? "").trim()) return;
    onChange({ note: PAINT_ITEM_NOTE_DEFAULT });
  }, [item.note, noteOn, onChange]);
  return (
    <>
      <div className={`paint-item-block${item.pdf_hidden ? " paint-item-row--pdf-hidden" : ""}`}>
      <div
        className={`paint-item-row${dragging ? " paint-item-row--dragging" : ""}${dragOver ? " paint-item-row--dragover" : ""}`}
        data-index={index}
        data-paint-item-id={item.id || undefined}
        role="row"
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={(e) => {
          if (Array.from(e.dataTransfer.types).includes("Files")) return;
          e.preventDefault();
          e.stopPropagation();
          onDrop();
        }}
      >
        <button
          type="button"
          className="paint-row-handle"
          draggable
          aria-label={`Reorder row ${index + 1}`}
          title="Drag to reorder"
          onDragStart={(e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(index));
            onDragStart();
          }}
          onDragEnd={onDragEnd}
        >
          ⠿
        </button>

        <div className="paint-col paint-col-label" role="cell">
          <input
            value={item.label}
            readOnly={autoLabel}
            className={autoLabel ? "readonly" : undefined}
            onChange={(e) => onChange({ label: e.target.value })}
            aria-label={`Label row ${index + 1}`}
            title={item.label.trim() || undefined}
          />
        </div>

        {showFloor && (
          <div className="paint-col paint-col-floor" role="cell">
            <input
              value={item.floor}
              placeholder="Walls, ceilings…"
              onChange={(e) => onChange({ floor: e.target.value })}
              aria-label={`Location row ${index + 1}`}
              title={item.floor.trim() || undefined}
            />
          </div>
        )}

        <div className="paint-col paint-col-color" role="cell">
          <div className={`paint-color-field${missingColor ? " paint-color-field--warn" : ""}`}>
            {item.color_hex && item.color.trim() ? (
              <span
                className="paint-color-swatch"
                style={{ background: item.color_hex }}
                role="img"
                aria-label={`${item.color.trim()} swatch`}
                title={`${item.color_hex} (screen approximation)`}
              />
            ) : null}
            <input
              value={item.color}
              placeholder="SW7004 or color name"
              onChange={(e) => onChange(item.color_hex ? { color: e.target.value, color_hex: "" } : { color: e.target.value })}
              onKeyDown={onColorKeyDown}
              aria-label={`Color row ${index + 1}`}
              title={item.color.trim() || "Type a color number, then Enter, Tab, or search"}
            />
            <button
              type="button"
              className="btn btn-small btn-secondary paint-color-lookup-btn paint-color-lookup-btn--icon"
              disabled={!colors || !item.color.trim()}
              onClick={runColorLookup}
              title="Look up color name from catalog"
              aria-label="Look up color"
            >
              <SearchIcon />
            </button>
          </div>
        </div>

        {showPreviousColor && (
          <div className="paint-col paint-col-prev" role="cell">
            <input
              value={item.previous_color}
              onChange={(e) => onChange({ previous_color: e.target.value })}
              aria-label={`Previous color row ${index + 1}`}
              title={item.previous_color.trim() || undefined}
            />
          </div>
        )}

        <div className="paint-col paint-col-product" role="cell">
          <PaintProductSelect
            value={productDisplay}
            products={products}
            ariaLabel={`Product row ${index + 1}`}
            onChange={(productName, manufacturer) => {
              const nextOptions = sheensForPaintItem(
                { ...item, product: productName, manufacturer },
                catalogProducts?.length ? catalogProducts : products,
                sheenOptions,
                { storedOnly: locked },
              );
              const kept = parseSheenSelection(item.sheen, nextOptions).filter((sheen) =>
                nextOptions.some((option) => option.toLowerCase() === sheen.toLowerCase()),
              );
              onChange({
                product: productName,
                manufacturer,
                sheen: formatSheenSelection(kept),
                primer_override_id: primerOverrideAfterProductChange(
                  productName,
                  manufacturer,
                  item.primer_override_id,
                  products,
                ),
              });
            }}
          />
        </div>

        <div className="paint-col paint-col-system" role="cell">
          <PaintSystemField
            item={item}
            products={catalogProducts?.length ? catalogProducts : products}
            sheenOptions={sheenOptions}
            index={index}
            locked={locked}
            onChange={onChange}
          />
        </div>

        <div className="paint-col paint-col-sheen" role="cell">
          <PaintSheenSelect
            value={item.sheen}
            options={productSheens}
            emptyLabel="⚠ Sheen"
            emptyTitle="⚠ Select sheen"
            className={missingSheen ? "paint-field-select--warn" : undefined}
            ariaLabel={`Sheen row ${index + 1}`}
            onChange={(sheen) => onChange({ sheen })}
          />
        </div>

        {revisionChange ? (
          <div className="paint-col paint-col-rev-status" role="cell">
            <button
              type="button"
              className={`paint-rev-status${
                revisionChange === "NEW"
                  ? " paint-rev-status--new"
                  : revisionChange === "REVISED"
                    ? " paint-rev-status--revised"
                    : revisionChange === "Removed"
                      ? " paint-rev-status--removed"
                      : " paint-rev-status--unchanged"
              }`}
              title="Click to change status (REVISED → NEW → No Change → Removed)"
              aria-label={`Status ${revisionChange}. Click to change.`}
              onClick={() => onChange({ revision_change: nextPaintRevisionChange(revisionChange) })}
            >
              {revisionChange}
            </button>
          </div>
        ) : null}

        <div className="paint-row-actions" role="cell">
          <PaintRowMenu
            index={index}
            total={total}
            tracked={Boolean(item.special_order)}
            noted={noteOn}
            pdfHidden={Boolean(item.pdf_hidden)}
            inPacket={inPacket}
            packetDisabled={!item.product.trim() && !item.manufacturer.trim()}
            onTrack={() => onChange({ special_order: !item.special_order })}
            onNote={() =>
              onChange(
                noteOn
                  ? { show_note: false }
                  : { show_note: true, note: (item.note ?? "").trim() ? item.note : PAINT_ITEM_NOTE_DEFAULT },
              )
            }
            onPdfHidden={() => onChange({ pdf_hidden: !item.pdf_hidden })}
            onIncludeInPacket={onIncludeInPacket}
            onAddToTransmittal={onAddToTransmittal}
            transmittalDisabled={transmittalDisabled}
            onDuplicate={onDuplicate}
            onRemove={onRemove}
          />
        </div>
      </div>
      {noteOn ? (
        <label className="paint-item-note" style={{ gridColumn: "2 / -1" }}>
          {item.label.trim() ? <span className="paint-item-note-label">{item.label.trim()}:</span> : null}
          <input
            value={item.note ?? ""}
            placeholder={PAINT_ITEM_NOTE_DEFAULT}
            onChange={(e) => onChange({ note: e.target.value })}
            aria-label={`Note for row ${index + 1}`}
          />
        </label>
      ) : null}
      </div>

      {lookupOpen && (
        <ColorLookupModal
          query={lookupQuery}
          matches={lookupMatches}
          onSelect={onLookupSelect}
          onClose={() => setLookupOpen(false)}
        />
      )}
    </>
  );
}
