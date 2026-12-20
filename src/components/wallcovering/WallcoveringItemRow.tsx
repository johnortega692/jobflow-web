import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { FLOOR_ORDER } from "../../lib/printCore";
import { isTrackInfillItem } from "../../lib/wcTrackInfill";
import { normalizeWcComponents } from "../../lib/wcComponents";
import type { WallcoveringItem } from "../../types/tradeDocuments";
import { WcComponentEditor } from "./WcComponentEditor";

const CONTENT_UNITS = ["LY", "SY", "RL", "EA"] as const;
const TRACK_UNITS = ["LF", "EA"] as const;

type Props = {
  item: WallcoveringItem;
  index: number;
  totalContent: number;
  showPreviousColor: boolean;
  autoLabel: boolean;
  showFloor: boolean;
  dragging: boolean;
  dragOver: boolean;
  onChange: (patch: Partial<WallcoveringItem>) => void;
  onRemove: () => void;
  onDragStart: () => void;
  onDragOver: (e: DragEvent) => void;
  onDragLeave: () => void;
  onDrop: () => void;
  onDragEnd: () => void;
};

function qtyInputValue(raw: string): string {
  return raw.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
}

function WcItemMenu({
  index,
  panels,
  includeInSubmittal,
  canRemove,
  onPanels,
  onIncludeInSubmittal,
  onRemove,
}: {
  index: number;
  panels: boolean;
  includeInSubmittal: boolean;
  canRemove: boolean;
  onPanels: (checked: boolean) => void;
  onIncludeInSubmittal: (checked: boolean) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const place = useCallback(() => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 220;
    const height = 132;
    const left = Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8));
    const below = rect.bottom + 6;
    const top = below + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 6) : below;
    setPos({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    place();
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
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
    <div className="wc-row-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="wc-row-more"
        aria-label={`More actions for row ${index + 1}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="More actions"
        onClick={() => {
          if (open) {
            setOpen(false);
            return;
          }
          place();
          setOpen(true);
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="5" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="12" cy="19" r="1.7" />
        </svg>
      </button>
      {open && pos ? (
        <div className="wc-row-menu-pop" role="menu" style={{ top: pos.top, left: pos.left }}>
          <label
            className="wc-row-menu-check"
            title="Mark this item as wallcovering panels. Shows fabricated assembly, shop drawings, and E84 Class A, and tracks it as panels."
          >
            <input
              type="checkbox"
              role="menuitemcheckbox"
              aria-checked={panels}
              checked={panels}
              onChange={(event) => onPanels(event.target.checked)}
            />
            Panel
          </label>
          <label
            className="wc-row-menu-check"
            title="Include this item on the submittal PDF. Uncheck to keep the item on this page and leave it off the PDF."
          >
            <input
              type="checkbox"
              role="menuitemcheckbox"
              aria-checked={includeInSubmittal}
              checked={includeInSubmittal}
              onChange={(event) => onIncludeInSubmittal(event.target.checked)}
            />
            Submittal
          </label>
          <div className="wc-row-menu-rule" role="separator" />
          <button
            type="button"
            role="menuitem"
            className="wc-row-menu-delete"
            disabled={!canRemove}
            onClick={() => {
              setOpen(false);
              onRemove();
            }}
          >
            Delete
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function WallcoveringItemRow({
  item,
  index,
  totalContent,
  showPreviousColor,
  autoLabel,
  showFloor,
  dragging,
  dragOver,
  onChange,
  onRemove,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
}: Props) {
  const isTrack = isTrackInfillItem(item);
  const missingMfr = !isTrack && !item.manufacturer.trim();
  const missingColor = !isTrack && !item.color.trim();
  const missingQty = !isTrack && !item.qty.trim();
  const unitOptions: readonly string[] = isTrack ? TRACK_UNITS : CONTENT_UNITS;
  const unitValue = unitOptions.includes(item.unit) ? item.unit : isTrack ? "LF" : "LY";
  const [linksOpen, setLinksOpen] = useState(false);
  const imageUrl = item.image_url.trim();
  const linkCount = (imageUrl ? 1 : 0) + (item.product_page_url.trim() ? 1 : 0);

  return (
    <div
      className={`wc-item-block${isTrack ? " wc-item-block--track" : ""}${dragging ? " wc-item-block--dragging" : ""}${dragOver ? " wc-item-block--dragover" : ""}`}
      data-index={index}
      onDragOver={isTrack ? undefined : onDragOver}
      onDragLeave={isTrack ? undefined : onDragLeave}
      onDrop={
        isTrack
          ? undefined
          : (e) => {
              e.preventDefault();
              onDrop();
            }
      }
    >
      <div className="wc-item-head">
      <div
        className={`wc-item-tier1${showPreviousColor ? " wc-item-tier1--substitution" : ""}`}
        role="row"
      >
        {isTrack ? (
          <span className="wc-row-handle-spacer" aria-hidden />
        ) : (
          <button
            type="button"
            className="wc-row-handle"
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
        )}

        <div className="wc-col wc-col-label" role="cell">
          {isTrack ? (
            <span className="wc-track-badge">TRACK</span>
          ) : (
            <label className="wc-inset-field wc-inset-field--label">
              <span className="wc-inset-label">Label</span>
              <input
                value={item.label}
                readOnly={autoLabel}
                className={autoLabel ? "readonly" : undefined}
                onChange={(e) => onChange({ label: e.target.value })}
                aria-label={`Label row ${index + 1}`}
              />
            </label>
          )}
          {imageUrl ? (
            <img className="wc-label-swatch" src={imageUrl} alt="" />
          ) : (
            <span className="wc-label-swatch wc-label-swatch--empty" aria-hidden="true" />
          )}
        </div>

        <div className="wc-col wc-col-mfr" role="cell">
          <label className="wc-inset-field">
            <span className="wc-inset-label">Manufacturer</span>
            <input
              value={item.manufacturer}
              className={missingMfr ? "wc-field--warn" : undefined}
              title={missingMfr ? "⚠ Add manufacturer" : undefined}
              onChange={(e) => onChange({ manufacturer: e.target.value })}
              aria-label={`Manufacturer row ${index + 1}`}
              readOnly={isTrack}
            />
          </label>
        </div>

        <div className="wc-col wc-col-product" role="cell">
          <label className="wc-inset-field">
            <span className="wc-inset-label">Product</span>
            <input
              value={item.product}
              title={item.product || undefined}
              onChange={(e) => onChange({ product: e.target.value })}
              aria-label={`Product row ${index + 1}`}
              readOnly={isTrack}
            />
          </label>
        </div>

        {showPreviousColor && !isTrack && (
          <div className="wc-col wc-col-prev" role="cell">
            <label className="wc-inset-field">
              <span className="wc-inset-label">Previous</span>
              <input
                value={item.previous_color}
                onChange={(e) => onChange({ previous_color: e.target.value })}
                aria-label={`Previous color row ${index + 1}`}
              />
            </label>
          </div>
        )}

        <div className="wc-col wc-col-color" role="cell">
          <label className="wc-inset-field">
            <span className="wc-inset-label">Color / pattern</span>
            <input
              value={isTrack ? "" : item.color}
              placeholder={isTrack ? "—" : missingColor ? "⚠ Color" : ""}
              className={missingColor ? "wc-field--warn" : undefined}
              title={missingColor ? "⚠ Add color / pattern" : undefined}
              disabled={isTrack}
              onChange={(e) => onChange({ color: e.target.value })}
              aria-label={`Color / pattern row ${index + 1}`}
            />
          </label>
        </div>

        <div className="wc-row-actions" role="cell">
          {!isTrack && (
            <WcItemMenu
              index={index}
              panels={item.panels}
              includeInSubmittal={item.include_in_submittal}
              canRemove={totalContent > 1}
              onPanels={(checked) => onChange({ panels: checked })}
              onIncludeInSubmittal={(checked) => onChange({ include_in_submittal: checked })}
              onRemove={onRemove}
            />
          )}
        </div>
      </div>

      <div className="wc-item-tier2" role="row">
        {isTrack ? (
          <>
            <p className="wc-track-hint muted small">Tracker sheet only — not printed on the submittal</p>
            <div className="wc-qty-group">
              <span className="wc-qty-prefix">Qty</span>
              <input
                className="wc-qty-input"
                inputMode="decimal"
                value={item.qty}
                onChange={(e) => onChange({ qty: qtyInputValue(e.target.value) })}
                aria-label="Track quantity"
              />
              <select
                className="wc-unit-select"
                value={unitValue}
                onChange={(e) => onChange({ unit: e.target.value })}
                aria-label="Track unit"
              >
                {TRACK_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div className="wc-col-notes">
              <input
                value={item.notes}
                placeholder="Notes"
                onChange={(e) => onChange({ notes: e.target.value })}
                aria-label="Track notes"
              />
            </div>
          </>
        ) : (
          <>
            {showFloor && (
              <label className="wc-inline-floor">
                <span>Floor</span>
                <select value={item.floor} onChange={(e) => onChange({ floor: e.target.value })}>
                  <option value="">—</option>
                  {FLOOR_ORDER.filter(Boolean).map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="wc-qty-group">
              <span className="wc-qty-prefix">Size</span>
              <input
                className="wc-size-input"
                value={item.size}
                placeholder={'54"'}
                onChange={(e) => onChange({ size: e.target.value })}
                aria-label={`Size row ${index + 1}`}
              />
            </div>
            <div className={`wc-qty-group${missingQty ? " wc-qty-group--warn" : ""}`}>
              <span className={`wc-qty-prefix${missingQty ? " wc-qty-prefix--warn" : ""}`}>Qty</span>
              <input
                className={`wc-qty-input${missingQty ? " wc-field--warn" : ""}`}
                inputMode="decimal"
                value={item.qty}
                placeholder={missingQty ? "⚠" : ""}
                title={missingQty ? "⚠ Add quantity" : undefined}
                onChange={(e) => onChange({ qty: qtyInputValue(e.target.value) })}
                aria-label={`Quantity row ${index + 1}`}
              />
              <select
                className="wc-unit-select"
                value={unitValue}
                onChange={(e) => onChange({ unit: e.target.value })}
                aria-label={`Unit row ${index + 1}`}
              >
                {CONTENT_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div className="wc-col-notes">
              <input
                value={item.notes}
                placeholder="Notes"
                onChange={(e) => onChange({ notes: e.target.value })}
                aria-label={`Notes row ${index + 1}`}
              />
            </div>
          </>
        )}
        <button
          type="button"
          className="wc-links-toggle wc-product-url-toggle"
          aria-expanded={linksOpen}
          onClick={() => setLinksOpen((open) => !open)}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 15l6 -6" />
            <path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464" />
            <path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463" />
          </svg>
          {linkCount ? `Links · ${linkCount}` : "Links"}
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {linksOpen ? <path d="M6 15l6 -6l6 6" /> : <path d="M6 9l6 6l6 -6" />}
          </svg>
        </button>
      </div>
      {linksOpen ? (
        <div className="wc-item-links-fields">
          <label>
            Image URL
            <input
              type="url"
              inputMode="url"
              value={item.image_url}
              placeholder="https://"
              onChange={(e) => onChange({ image_url: e.target.value })}
              aria-label={`Image URL row ${index + 1}`}
            />
          </label>
          <label>
            Product page
            <input
              type="url"
              inputMode="url"
              value={item.product_page_url}
              placeholder="https://"
              onChange={(e) => onChange({ product_page_url: e.target.value })}
              aria-label={`Product page URL row ${index + 1}`}
            />
          </label>
        </div>
      ) : null}
      </div>
      {!isTrack ? (
        <WcComponentEditor
          parentLabel={item.label}
          components={normalizeWcComponents(item.components, item.label)}
          mode="submittal"
          panels={item.panels}
          fabricatedAssembly={item.fabricatedAssembly}
          shopDrawings={item.shopDrawings}
          e84ClassA={item.e84ClassA}
          onChange={(components) => onChange({ components })}
          onPanelFlags={(patch) => onChange(patch)}
        />
      ) : null}
    </div>
  );
}
