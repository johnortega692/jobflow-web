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
  paintProductTopcoat,
  sheensForPaintProduct,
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

type SystemBadgeState = "paired" | "changed" | "none";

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
  if (primer.tag === "override") return "changed";
  if (primer.tag === "paired") return "paired";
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
      ? `Primer: ${primerName} (paired)`
      : primer.tag === "override"
        ? `Primer: ${primerName} (changed)`
        : "Primer: none";
  const topcoatPart = topcoatName ? `Top coat: ${topcoatName} (paired)` : "Top coat: none";
  return `${primerPart} / ${topcoatPart}`;
}

function PaintSystemField({
  item,
  products,
  index,
  onChange,
}: {
  item: PaintItem;
  products: PaintProduct[];
  index: number;
  onChange: (patch: Partial<PaintItem>) => void;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const primer = useMemo(() => paintItemPrimerView(item, products), [item, products]);
  const catalog = useMemo(
    () => findCatalogPaintProduct(products, item.product, item.manufacturer),
    [item.manufacturer, item.product, products],
  );
  const topcoat = useMemo(() => paintProductTopcoat(catalog, products), [catalog, products]);
  const topcoatName = topcoat?.product.trim() ?? "";
  const tooltip = systemTooltip(primer, topcoatName);
  const primerState = primer.show ? primerBadgeState(primer) : "none";
  const topcoatState: SystemBadgeState = topcoatName ? "paired" : "none";
  const pairedPrimerId =
    catalog?.paired_primer_id && paintPrimers(products).some((row) => row.id === catalog.paired_primer_id)
      ? catalog.paired_primer_id
      : "";
  const primerValue =
    primer.selectValue === PAINT_PRIMER_OVERRIDE_NONE
      ? PAINT_PRIMER_OVERRIDE_NONE
      : primer.selectValue || pairedPrimerId;
  const primerDiffers = Boolean((item.primer_override_id ?? "").trim());
  const ownVendor = catalog ? catalogPickerVendor(catalog) : item.manufacturer.trim();
  const primerOptions = useMemo(() => {
    const options = uniquePickerOptions(products, (product) => Boolean(product.is_primer), primerValue);
    options.push({ id: PAINT_PRIMER_OVERRIDE_NONE, name: "None (self-priming)", vendor: "" });
    return options;
  }, [primerValue, products]);
  const topcoatOptions = useMemo(
    () => uniquePickerOptions(products, (product) => product.id !== catalog?.id, catalog?.paired_topcoat_id ?? ""),
    [catalog?.id, catalog?.paired_topcoat_id, products],
  );
  const title = `${item.label.trim() || `Row ${index + 1}`} · ${item.product.trim() || "No product"}`;

  const close = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }, []);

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
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [close, open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="paint-system-btn"
        aria-label={tooltip}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tip={tooltip}
        onClick={() => (open ? close(true) : setOpen(true))}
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
              <h3 id={`paint-system-title-${index}`} className="paint-system-popup-title">{title}</h3>
              {primer.show ? (
                <label className="paint-system-popup-field">
                  <span>Primer</span>
                  <ProductPicker
                    options={primerOptions}
                    value={primerValue}
                    ownVendor={ownVendor}
                    label={`Primer row ${index + 1}`}
                    emptyLabel={primer.firstLabel}
                    onChange={(value) => {
                      if (!value || value === pairedPrimerId) onChange({ primer_override_id: null });
                      else onChange({ primer_override_id: value });
                    }}
                  />
                </label>
              ) : null}
              <label className="paint-system-popup-field">
                <span>Top coat</span>
                <ProductPicker
                  options={topcoatOptions}
                  value={catalog?.paired_topcoat_id ?? ""}
                  ownVendor={ownVendor}
                  label={`Top coat row ${index + 1}`}
                  emptyLabel="None"
                  disabled
                  onChange={() => undefined}
                />
              </label>
              <div className="paint-system-popup-actions">
                {primerDiffers ? (
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => onChange({ primer_override_id: null })}
                  >
                    Reset to paired
                  </button>
                ) : null}
                <button type="button" className="btn btn-primary btn-small" onClick={() => close(true)}>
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
    () => sheensForPaintProduct(products, item.product, sheenOptions),
    [item.product, products, sheenOptions],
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
              const nextOptions = sheensForPaintProduct(products, productName, sheenOptions);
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
            index={index}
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
