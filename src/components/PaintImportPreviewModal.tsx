import { useEffect, useMemo, useRef, useState } from "react";
import {
  prepareImportedPaintRow,
  savedImportedPaintText,
  type ExtractedPaintRow,
} from "../lib/paintImageImport";
import type { PaintProduct } from "../lib/paintCatalog";
import { PaintProductSelect } from "./paint/PaintFieldSelects";
import {
  DEFAULT_PAINT_SECONDARY_SPEC_SECTION,
  DEFAULT_WC_SPEC_SECTION,
  loadSpecSections,
  withEnsuredSpecSection,
} from "../lib/specSections";
import { paintSpecSectionShortLabel } from "../types/tradeDocuments";

type ImportRow = ExtractedPaintRow & {
  id: string;
  specIndex: number;
};

type Snapshot = {
  rows: ImportRow[];
  sections: string[];
};

type Props = {
  rows: ExtractedPaintRow[];
  imageUrl: string;
  products?: PaintProduct[];
  sheens?: string[];
  specSections?: string[];
  existingLabelsBySection?: string[][];
  onConfirm: (rows: ExtractedPaintRow[], sections: string[]) => boolean | void;
  onCancel: () => void;
};

const ZOOM = 2.5;
const LENS_SIZE = 168;

function objectPositionOffset(token: string, free: number) {
  const value = token.trim().toLowerCase();
  if (value === "left" || value === "top") return 0;
  if (value === "right" || value === "bottom") return free;
  if (value === "center") return free / 2;
  if (value.endsWith("%")) {
    const pct = Number.parseFloat(value);
    return Number.isFinite(pct) ? free * (pct / 100) : free / 2;
  }
  if (value.endsWith("px")) {
    const px = Number.parseFloat(value);
    return Number.isFinite(px) ? px : free / 2;
  }
  return free / 2;
}

function parseObjectPosition(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { x: "50%", y: "50%" };
  if (parts.length === 1) {
    const only = parts[0].toLowerCase();
    if (only === "top" || only === "bottom") return { x: "center", y: only };
    return { x: only, y: "center" };
  }
  const [first, second] = parts;
  const firstKey = first.toLowerCase();
  const secondKey = second.toLowerCase();
  if (firstKey === "top" || firstKey === "bottom" || secondKey === "left" || secondKey === "right") {
    return { x: second, y: first };
  }
  return { x: first, y: second };
}

function drawnImageBox(img: HTMLImageElement) {
  const boxW = img.clientWidth;
  const boxH = img.clientHeight;
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH || !boxW || !boxH) return { x: 0, y: 0, w: boxW, h: boxH };
  const scale = Math.min(boxW / natW, boxH / natH);
  const w = natW * scale;
  const h = natH * scale;
  const position = parseObjectPosition(getComputedStyle(img).objectPosition);
  return {
    x: objectPositionOffset(position.x, boxW - w),
    y: objectPositionOffset(position.y, boxH - h),
    w,
    h,
  };
}

export function PaintImportMagnifier({
  src,
  alt,
  onError,
}: {
  src: string;
  alt: string;
  onError?: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [active, setActive] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [drawn, setDrawn] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [imgOffset, setImgOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    const sync = () => setDrawn(drawnImageBox(img));
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(img);
    img.addEventListener("load", sync);
    return () => {
      ro.disconnect();
      img.removeEventListener("load", sync);
    };
  }, [src]);

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    const wrap = wrapRef.current;
    const img = imgRef.current;
    if (!wrap || !img) return;
    const wrapRect = wrap.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();
    const box = drawnImageBox(img);
    const x = e.clientX - imgRect.left;
    const y = e.clientY - imgRect.top;
    if (x < box.x || y < box.y || x > box.x + box.w || y > box.y + box.h) {
      setActive(false);
      return;
    }
    setDrawn(box);
    setImgOffset({ x: imgRect.left - wrapRect.left, y: imgRect.top - wrapRect.top });
    setPos({ x, y });
    setActive(true);
  }

  const bgW = drawn.w * ZOOM;
  const bgH = drawn.h * ZOOM;
  const bgX = -(pos.x - drawn.x) * ZOOM + LENS_SIZE / 2;
  const bgY = -(pos.y - drawn.y) * ZOOM + LENS_SIZE / 2;

  return (
    <div
      ref={wrapRef}
      className="paint-import-magnifier-wrap"
      onMouseMove={onMove}
      onMouseLeave={() => setActive(false)}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        className="paint-import-preview-img"
        draggable={false}
        onError={onError}
      />
      {active && drawn.w > 0 ? (
        <div
          className="paint-import-magnifier-lens"
          style={{
            left: imgOffset.x + pos.x - LENS_SIZE / 2,
            top: imgOffset.y + pos.y - LENS_SIZE / 2,
            width: LENS_SIZE,
            height: LENS_SIZE,
            backgroundImage: `url(${src})`,
            backgroundSize: `${bgW}px ${bgH}px`,
            backgroundPosition: `${bgX}px ${bgY}px`,
          }}
          aria-hidden
        />
      ) : null}
      <p className="muted small paint-import-magnifier-hint">Hover to magnify</p>
    </div>
  );
}

function newRowId(): string {
  return `import-${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`;
}

function sectionKey(section: string): string {
  return section
    .trim()
    .toLowerCase()
    .replace(/\s*[-–—]\s*/g, " ");
}

function cloneRows(rows: ImportRow[]): ImportRow[] {
  return rows.map((row) => ({ ...row }));
}

export function PaintImportPreviewModal({
  rows: initialRows,
  imageUrl,
  products = [],
  sheens = [],
  specSections,
  existingLabelsBySection = [],
  onConfirm,
  onCancel,
}: Props) {
  const grouped = Boolean(specSections?.length);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const addingRef = useRef(false);
  const [sections, setSections] = useState<string[]>(() =>
    specSections?.length ? [...specSections] : ["Imported items"],
  );
  const [rows, setRows] = useState<ImportRow[]>(() =>
    initialRows.map((row) => ({
      ...prepareImportedPaintRow(row, products, sheens),
      id: newRowId(),
      specIndex: 0,
    })),
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const [dirty, setDirty] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [narrow, setNarrow] = useState(() => window.matchMedia("(max-width: 720px)").matches);
  const [catalog, setCatalog] = useState<string[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [dragRowId, setDragRowId] = useState<string | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 720px)");
    const sync = () => setNarrow(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadSpecSections()
      .then((list) => {
        if (cancelled) return;
        let next = withEnsuredSpecSection(list, DEFAULT_PAINT_SECONDARY_SPEC_SECTION);
        next = withEnsuredSpecSection(next, DEFAULT_WC_SPEC_SECTION);
        setCatalog(next);
      })
      .catch(() => {
        if (!cancelled) setCatalog([DEFAULT_WC_SPEC_SECTION, DEFAULT_PAINT_SECONDARY_SPEC_SECTION]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function clampOffset(next: { x: number; y: number }) {
    const dialog = dialogRef.current;
    if (!dialog) return next;
    const rect = dialog.getBoundingClientRect();
    const header = 48;
    const minX = 16 - (rect.left - next.x + offset.x);
    const maxX = window.innerWidth - 16 - (rect.right - next.x + offset.x);
    const minY = 8 - (rect.top - next.y + offset.y);
    const maxY = window.innerHeight - header - (rect.top - next.y + offset.y);
    return {
      x: Math.min(maxX, Math.max(minX, next.x)),
      y: Math.min(maxY, Math.max(minY, next.y)),
    };
  }

  useEffect(() => {
    function onResize() {
      setOffset((current) => clampOffset(current));
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [offset.x, offset.y]);

  function requestClose() {
    if (dirty) {
      setDiscardOpen(true);
      return;
    }
    onCancel();
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (discardOpen) {
        setDiscardOpen(false);
        return;
      }
      requestClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [discardOpen, dirty]);

  function markDirty() {
    setDirty(true);
  }

  function pushUndo() {
    setUndoStack((stack) => [...stack, { rows: cloneRows(rows), sections: [...sections] }]);
  }

  function undo() {
    setUndoStack((stack) => {
      const previous = stack[stack.length - 1];
      if (!previous) return stack;
      const currentById = new Map(rows.map((row) => [row.id, row]));
      setRows(
        previous.rows.map((row) => {
          const current = currentById.get(row.id);
          return current ? { ...current, specIndex: row.specIndex } : { ...row };
        }),
      );
      setSections([...previous.sections]);
      setSelected([]);
      return stack.slice(0, -1);
    });
  }

  function patchRow(id: string, patch: Partial<ImportRow>) {
    markDirty();
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function selectedRows() {
    const ids = new Set(selected);
    return rows.filter((row) => ids.has(row.id));
  }

  function moveSelected(specIndex: number) {
    if (!selected.length) return;
    pushUndo();
    markDirty();
    const ids = new Set(selected);
    setRows((prev) => prev.map((row) => (ids.has(row.id) ? { ...row, specIndex } : row)));
    setMoveOpen(false);
  }

  function copySelected(specIndex: number) {
    const picked = selectedRows();
    if (!picked.length) return;
    pushUndo();
    markDirty();
    setRows((prev) => [
      ...prev,
      ...picked.map((row) => ({
        ...row,
        id: newRowId(),
        specIndex,
      })),
    ]);
    setCopyOpen(false);
  }

  function removeSelected() {
    if (!selected.length) return;
    pushUndo();
    markDirty();
    const ids = new Set(selected);
    setRows((prev) => prev.filter((row) => !ids.has(row.id)));
    setSelected([]);
  }

  function addSection(section: string) {
    if (sections.some((current) => sectionKey(current) === sectionKey(section))) return;
    pushUndo();
    markDirty();
    setSections((prev) => [...prev, section]);
    setAddOpen(false);
  }

  const conflicts = useMemo(() => {
    const messages = new Map<string, string>();
    sections.forEach((_, specIndex) => {
      const seen = new Map<string, string>();
      for (const label of existingLabelsBySection[specIndex] ?? []) {
        const key = label.trim().toLowerCase();
        if (key) seen.set(key, label.trim());
      }
      for (const row of rows.filter((item) => item.specIndex === specIndex)) {
        const key = row.label.trim().toLowerCase();
        if (!key) continue;
        if (seen.has(key)) {
          messages.set(row.id, `${row.label.trim()} is already used in this section.`);
        } else {
          seen.set(key, row.label.trim());
        }
      }
    });
    return messages;
  }, [existingLabelsBySection, rows, sections]);

  const readyRows = rows.filter((row) => row.label.trim());
  const sectionCount = new Set(readyRows.map((row) => row.specIndex)).size;
  const canAdd = readyRows.length > 0 && conflicts.size === 0;
  const availableSections = catalog.filter(
    (section) => !sections.some((current) => sectionKey(current) === sectionKey(section)),
  );

  function confirmAdd() {
    if (!canAdd || addingRef.current) return;
    addingRef.current = true;
    const originalCount = specSections?.length ?? 0;
    const keptSections = grouped
      ? sections.filter(
          (section, index) =>
            index < originalCount || readyRows.some((row) => row.specIndex === index && section),
        )
      : sections;
    const indexMap = new Map<number, number>();
    sections.forEach((section, index) => {
      const nextIndex = keptSections.indexOf(section);
      if (nextIndex >= 0) indexMap.set(index, nextIndex);
    });
    const payload = readyRows.map((row) => ({
      ...row,
      product: savedImportedPaintText(row.product),
      sheen: savedImportedPaintText(row.sheen),
      specIndex: indexMap.get(row.specIndex) ?? 0,
    }));
    const ok = onConfirm(payload, grouped ? keptSections : specSections ?? []);
    if (ok === false) addingRef.current = false;
  }

  function onHeaderPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (narrow) return;
    const target = e.target as HTMLElement;
    if (target.closest("button, input, select, textarea, a")) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    dragRef.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onHeaderPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current || narrow) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const width = dialog.offsetWidth;
    const nextLeft = e.clientX - dragRef.current.dx;
    const nextTop = e.clientY - dragRef.current.dy;
    const centeredLeft = (window.innerWidth - width) / 2;
    const centeredTop = Math.max(16, (window.innerHeight - dialog.offsetHeight) / 2);
    setOffset(
      clampOffset({
        x: nextLeft - centeredLeft,
        y: nextTop - centeredTop,
      }),
    );
  }

  function onHeaderPointerUp() {
    dragRef.current = null;
  }

  return (
    <div className="modal-backdrop paint-import-preview-backdrop" role="presentation">
      <div
        ref={dialogRef}
        className={`modal card paint-import-preview-modal${narrow ? " paint-import-preview-modal--full" : ""}`}
        role="dialog"
        aria-labelledby="paint-import-preview-title"
        aria-modal="true"
        style={narrow ? undefined : { transform: `translate(${offset.x}px, ${offset.y}px)` }}
      >
        <div
          className="paint-import-preview-header"
          onPointerDown={onHeaderPointerDown}
          onPointerMove={onHeaderPointerMove}
          onPointerUp={onHeaderPointerUp}
        >
          <div>
            <h3 id="paint-import-preview-title">Review AI import</h3>
            <p className="muted small">
              Check the source image and extracted rows. Edit, move, or remove anything wrong, then add to the
              paint list.
            </p>
          </div>
          <button type="button" className="paint-import-preview-close" onClick={requestClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className="paint-import-preview-scroll">
          <PaintImportMagnifier src={imageUrl} alt="Imported paint schedule" />

          {selected.length ? (
            <div className="paint-import-preview-bar">
              <span>{selected.length} selected</span>
              {grouped ? (
                <>
                  <div className="paint-import-preview-menu-anchor">
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => setMoveOpen((open) => !open)}>
                      Move to…
                    </button>
                    {moveOpen ? (
                      <div className="paint-import-preview-menu">
                        {sections.map((section, index) => (
                          <button key={`move-${section}-${index}`} type="button" onClick={() => moveSelected(index)}>
                            {paintSpecSectionShortLabel(section, section)}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div className="paint-import-preview-menu-anchor">
                    <button type="button" className="btn btn-secondary btn-small" onClick={() => setCopyOpen((open) => !open)}>
                      Copy to…
                    </button>
                    {copyOpen ? (
                      <div className="paint-import-preview-menu">
                        {sections.map((section, index) => (
                          <button key={`copy-${section}-${index}`} type="button" onClick={() => copySelected(index)}>
                            {paintSpecSectionShortLabel(section, section)}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}
              <button type="button" className="btn btn-secondary btn-small" onClick={removeSelected}>
                Remove
              </button>
              <button type="button" className="btn btn-secondary btn-small" disabled={!undoStack.length} onClick={undo}>
                Undo
              </button>
            </div>
          ) : undoStack.length ? (
            <div className="paint-import-preview-bar">
              <button type="button" className="btn btn-secondary btn-small" onClick={undo}>
                Undo
              </button>
            </div>
          ) : null}

          {sections.map((section, specIndex) => {
            const sectionRows = rows.filter((row) => row.specIndex === specIndex);
            const allSelected = sectionRows.length > 0 && sectionRows.every((row) => selected.includes(row.id));
            return (
              <section
                key={`${section}-${specIndex}`}
                className={`paint-import-preview-group${dragRowId ? " is-drop" : ""}`}
                onDragOver={(e) => {
                  if (!dragRowId) return;
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!dragRowId) return;
                  const row = rows.find((item) => item.id === dragRowId);
                  setDragRowId(null);
                  if (!row || row.specIndex === specIndex) return;
                  pushUndo();
                  markDirty();
                  setRows((prev) => prev.map((item) => (item.id === row.id ? { ...item, specIndex } : item)));
                }}
              >
                <div className="paint-import-preview-group-head">
                  <label>
                    <input
                      type="checkbox"
                      checked={allSelected}
                      disabled={!sectionRows.length}
                      onChange={() => {
                        const ids = sectionRows.map((row) => row.id);
                        setSelected((prev) =>
                          allSelected ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])],
                        );
                      }}
                    />
                    <strong>
                      {grouped
                        ? `${specIndex === 0 ? "Primary" : paintSpecSectionShortLabel(section)} · ${section}`
                        : section}
                    </strong>
                  </label>
                  <span className="muted small">
                    {sectionRows.length} item{sectionRows.length === 1 ? "" : "s"}
                  </span>
                </div>
                {sectionRows.length === 0 ? (
                  <p className="muted small paint-import-preview-empty">No items yet</p>
                ) : (
                  <div className="paint-import-preview-table-wrap">
                    <table className="paint-settings-table paint-import-preview-table">
                      <thead>
                        <tr>
                          <th />
                          <th />
                          <th>Label</th>
                          <th>Mfr</th>
                          <th>Color</th>
                          <th>Product</th>
                          <th>Sheen</th>
                          <th>Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sectionRows.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <input
                                type="checkbox"
                                checked={selected.includes(row.id)}
                                onChange={() =>
                                  setSelected((prev) =>
                                    prev.includes(row.id) ? prev.filter((id) => id !== row.id) : [...prev, row.id],
                                  )
                                }
                              />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="paint-import-preview-handle"
                                draggable
                                aria-label={`Move ${row.label || "row"}`}
                                onDragStart={() => setDragRowId(row.id)}
                                onDragEnd={() => setDragRowId(null)}
                              >
                                ::
                              </button>
                            </td>
                            <td data-label="Label">
                              <input value={row.label} onChange={(e) => patchRow(row.id, { label: e.target.value })} />
                              {conflicts.get(row.id) ? (
                                <p className="paint-import-preview-error">{conflicts.get(row.id)}</p>
                              ) : null}
                            </td>
                            <td data-label="Mfr">
                              <input
                                value={row.manufacturer}
                                onChange={(e) => patchRow(row.id, { manufacturer: e.target.value })}
                              />
                            </td>
                            <td data-label="Color">
                              <input value={row.color} onChange={(e) => patchRow(row.id, { color: e.target.value })} />
                            </td>
                            <td data-label="Product">
                              {products.length ? (
                                <PaintProductSelect
                                  value={row.product ?? ""}
                                  products={products}
                                  ariaLabel={`Product for ${row.label || "row"}`}
                                  emptyLabel="Pick a product"
                                  onChange={(productName, manufacturer) =>
                                    patchRow(row.id, {
                                      product: productName,
                                      manufacturer: manufacturer || row.manufacturer,
                                      productCheck: false,
                                    })
                                  }
                                />
                              ) : (
                                <input
                                  value={row.product ?? ""}
                                  placeholder="Pick a product"
                                  title={row.product || "Pick a product"}
                                  onChange={(e) => patchRow(row.id, { product: e.target.value, productCheck: false })}
                                />
                              )}
                            </td>
                            <td data-label="Sheen">
                              <input
                                value={row.sheen ?? ""}
                                placeholder="Not listed"
                                title={row.sheen || "Not listed"}
                                onChange={(e) => patchRow(row.id, { sheen: e.target.value, sheenCheck: false })}
                              />
                              {row.sheenCheck ? <p className="paint-import-preview-check">Check</p> : null}
                            </td>
                            <td data-label="Notes">
                              <input
                                value={row.surfaces ?? ""}
                                onChange={(e) => patchRow(row.id, { surfaces: e.target.value })}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}

          {grouped ? (
            <div className="paint-import-preview-add-section">
              <button type="button" className="btn btn-secondary btn-small" onClick={() => setAddOpen((open) => !open)}>
                + Add spec section
              </button>
              {addOpen ? (
                <div className="paint-import-preview-menu">
                  {availableSections.length ? (
                    availableSections.map((section) => (
                      <button key={section} type="button" onClick={() => addSection(section)}>
                        {section}
                      </button>
                    ))
                  ) : (
                    <p className="muted small">All sections added</p>
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="paint-import-preview-actions">
          <button type="button" className="btn btn-secondary" onClick={requestClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={!canAdd} onClick={confirmAdd}>
            {grouped
              ? `Add ${readyRows.length} item${readyRows.length === 1 ? "" : "s"} to ${sectionCount} section${
                  sectionCount === 1 ? "" : "s"
                }`
              : `Add ${readyRows.length} item${readyRows.length === 1 ? "" : "s"} to list`}
          </button>
        </div>

        {discardOpen ? (
          <div className="paint-import-discard" role="alertdialog" aria-labelledby="paint-import-discard-title">
            <p id="paint-import-discard-title">Discard this import?</p>
            <div className="paint-import-preview-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setDiscardOpen(false)}>
                Keep editing
              </button>
              <button type="button" className="btn btn-primary" onClick={onCancel}>
                Discard
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
