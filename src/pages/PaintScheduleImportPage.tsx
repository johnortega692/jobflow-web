import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { PaintImportMagnifier } from "../components/PaintImportPreviewModal";
import { PaintProductSelect } from "../components/paint/PaintFieldSelects";
import { useAuth } from "../contexts/AuthContext";
import {
  loadFieldToolsPaintCatalog,
  loadPaintProducts,
  loadPaintSheens,
  type PaintProduct,
} from "../lib/paintCatalog";
import {
  extractPaintFromImage,
  imageFileFromClipboard,
  imageFileFromDataTransfer,
  MAX_IMAGE_BYTES,
} from "../lib/paintImageImport";
import {
  addPaintScheduleDraftToSubmittal,
  createPaintScheduleDraft,
  discardPaintScheduleDraft,
  downloadPaintScheduleImage,
  draftItemsFromExtractedRows,
  paintScheduleImagePreviewMessage,
  paintScheduleSvgRejected,
  existingLabelsBySection,
  listCompletedPaintScheduleImports,
  loadOpenPaintScheduleDraft,
  loadPaintScheduleImport,
  savePaintScheduleDraft,
  takePendingPaintScheduleFile,
  type PaintScheduleImportRecord,
} from "../lib/paintScheduleImport";
import type { PaintScheduleDraftItem, PaintScheduleDraftPayload } from "../lib/paintScheduleAdd";
import {
  DEFAULT_PAINT_SECONDARY_SPEC_SECTION,
  DEFAULT_WC_SPEC_SECTION,
  loadSpecSections,
  withEnsuredSpecSection,
} from "../lib/specSections";
import { useProjectTradeData } from "../lib/useProjectTradeData";
import {
  normalizePaintSubmittal,
  paintSpecSectionShortLabel,
  paintSpecSectionsOf,
} from "../types/tradeDocuments";
import type { ProjectForm } from "../types/database";

type Ctx = {
  project: ProjectForm;
  projectId: string;
  setProject: (p: ProjectForm) => void;
};

type Snapshot = {
  items: PaintScheduleDraftItem[];
  sections: string[];
};

function sectionKey(section: string): string {
  return section
    .trim()
    .toLowerCase()
    .replace(/\s*[-–—]\s*/g, " ");
}

function formatImportDate(value: string | null): string {
  if (!value) return "Unknown date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

export function PaintScheduleImportPage({ view = "draft" }: { view?: "draft" | "completed" }) {
  const { projectId } = useOutletContext<Ctx>();
  const { importId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { tradeData, loading: tradeLoading } = useProjectTradeData(projectId);
  const readOnly = view === "completed";
  const paintPath = `/projects/${projectId}/submittals/paint`;

  const [storeError, setStoreError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [record, setRecord] = useState<PaintScheduleImportRecord | null>(null);
  const [completed, setCompleted] = useState<PaintScheduleImportRecord[]>([]);
  const [items, setItems] = useState<PaintScheduleDraftItem[]>([]);
  const [sections, setSections] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imagePreviewNote, setImagePreviewNote] = useState<string | null>(null);
  const [products, setProducts] = useState<PaintProduct[]>([]);
  const [sheens, setSheens] = useState<string[]>([]);
  const [catalogsReady, setCatalogsReady] = useState(false);
  const [catalog, setCatalog] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "unsaved">("saved");
  const [addOpen, setAddOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [dragRowId, setDragRowId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recordRef = useRef<PaintScheduleImportRecord | null>(null);
  const saveTimer = useRef<number | null>(null);
  const imageUrlRef = useRef<string | null>(null);

  const submittal = useMemo(
    () => normalizePaintSubmittal(tradeData.paint_submittal),
    [tradeData.paint_submittal],
  );

  const replaceImageUrl = useCallback((url: string | null) => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    imageUrlRef.current = url;
    setImageUrl(url);
  }, []);

  useEffect(() => {
    return () => {
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        await loadFieldToolsPaintCatalog(true);
        const [visible, sheenList, specList] = await Promise.all([
          loadPaintProducts(user?.id ?? null),
          loadPaintSheens(user?.id ?? null),
          loadSpecSections(),
        ]);
        if (cancelled) return;
        setProducts(visible);
        setSheens(sheenList);
        let next = withEnsuredSpecSection(specList, DEFAULT_PAINT_SECONDARY_SPEC_SECTION);
        next = withEnsuredSpecSection(next, DEFAULT_WC_SPEC_SECTION);
        setCatalog(next);
      } catch (e) {
        if (!cancelled) setStoreError(e instanceof Error ? e.message : "Could not load paint catalogs");
      } finally {
        if (!cancelled) setCatalogsReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const applyRecord = useCallback(
    async (next: PaintScheduleImportRecord) => {
      recordRef.current = next;
      setRecord(next);
      setItems(next.payload.items);
      setSections(next.payload.sections.length ? next.payload.sections : paintSpecSectionsOf(submittal));
      setSaveState("saved");
      const previewNote = paintScheduleImagePreviewMessage(next.image_media_type);
      setImagePreviewNote(previewNote);
      if (previewNote) {
        replaceImageUrl(null);
        return;
      }
      if (next.image_path) {
        const image = await downloadPaintScheduleImage(next.image_path);
        if (image.error) setStoreError(image.error.message);
        else replaceImageUrl(image.url);
      }
    },
    [replaceImageUrl, submittal],
  );

  const startFromFile = useCallback(
    async (file: File) => {
      if (paintScheduleSvgRejected(file)) {
        setStoreError("SVG files cannot be used for paint schedule import. Choose a PNG, JPG, or another photo.");
        return;
      }
      if (!file.type.startsWith("image/")) {
        setStoreError("Choose an image file (PNG, JPG, etc.).");
        return;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        setStoreError(
          "Image is too large for upload. Crop the screenshot or save a smaller copy (under ~3 MB), then try again.",
        );
        return;
      }
      setBusy(true);
      setStoreError(null);
      setStatus("Reading the schedule…");
      try {
        const rows = await extractPaintFromImage(file);
        const payload: PaintScheduleDraftPayload = {
          sections: paintSpecSectionsOf(submittal),
          items: draftItemsFromExtractedRows(rows, products, sheens),
        };
        const created = await createPaintScheduleDraft({
          projectId,
          file,
          payload,
          userId: user?.id ?? null,
        });
        if (created.error || !created.draft) {
          setStoreError(created.error?.message ?? "Could not save the import draft.");
          if (created.draft) await applyRecord(created.draft);
          return;
        }
        await applyRecord(created.draft);
        setStatus("Draft saved.");
      } catch (e) {
        setStoreError(e instanceof Error ? e.message : "Import failed");
      } finally {
        setBusy(false);
      }
    },
    [applyRecord, products, projectId, sheens, submittal, user?.id],
  );

  useEffect(() => {
    if (tradeLoading || !catalogsReady) return;
    let cancelled = false;
    void (async () => {
      setStoreError(null);
      if (readOnly) {
        const listed = await listCompletedPaintScheduleImports(projectId);
        if (cancelled) return;
        if (listed.error) {
          setStoreError(listed.error.message);
          return;
        }
        setCompleted(listed.rows);
        const wanted = importId || searchParams.get("id") || listed.rows[0]?.id;
        if (!wanted) {
          setRecord(null);
          return;
        }
        const loaded = listed.rows.find((row) => row.id === wanted) ?? (await loadPaintScheduleImport(projectId, wanted)).row;
        if (cancelled) return;
        if (!loaded || loaded.status !== "completed") {
          setStoreError("That imported schedule was not found.");
          return;
        }
        await applyRecord(loaded);
        return;
      }

      const open = await loadOpenPaintScheduleDraft(projectId);
      if (cancelled) return;
      if (open.error) {
        setStoreError(open.error.message);
        return;
      }
      if (open.draft) {
        await applyRecord(open.draft);
        return;
      }
      const pending = takePendingPaintScheduleFile();
      if (pending) await startFromFile(pending);
    })();
    return () => {
      cancelled = true;
    };
  }, [applyRecord, catalogsReady, importId, projectId, readOnly, searchParams, startFromFile, tradeLoading]);

  const persistDraft = useCallback(
    async (nextItems: PaintScheduleDraftItem[], nextSections: string[]) => {
      const current = recordRef.current;
      if (!current || current.status !== "draft") return false;
      setSaveState("saving");
      const saved = await savePaintScheduleDraft({
        draft: current,
        payload: { items: nextItems, sections: nextSections },
        userId: user?.id ?? null,
      });
      if (saved.error || !saved.draft) {
        setSaveState("unsaved");
        setStoreError(saved.error?.message ?? "Could not save the import draft.");
        return false;
      }
      recordRef.current = saved.draft;
      setRecord(saved.draft);
      setSaveState("saved");
      return true;
    },
    [user?.id],
  );

  const queueSave = useCallback(
    (nextItems: PaintScheduleDraftItem[], nextSections: string[]) => {
      if (readOnly) return;
      setSaveState("unsaved");
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        void persistDraft(nextItems, nextSections);
      }, 400);
    },
    [persistDraft, readOnly],
  );

  function pushUndo() {
    setUndoStack((prev) => [...prev, { items: items.map((item) => ({ ...item })), sections: [...sections] }]);
  }

  function updateItems(next: PaintScheduleDraftItem[]) {
    setItems(next);
    queueSave(next, sections);
  }

  function updateSections(next: string[]) {
    setSections(next);
    queueSave(items, next);
  }

  const existingLabels = existingLabelsBySection(submittal);
  const conflicts = useMemo(() => {
    const messages = new Map<string, string>();
    sections.forEach((_, specIndex) => {
      const seen = new Map<string, string>();
      for (const label of existingLabels[specIndex] ?? []) {
        const key = label.trim().toLowerCase();
        if (key) seen.set(key, label.trim());
      }
      for (const row of items.filter((item) => item.specIndex === specIndex)) {
        const key = row.label.trim().toLowerCase();
        if (!key) continue;
        if (seen.has(key)) messages.set(row.id, `${row.label.trim()} is already used in this section.`);
        else seen.set(key, row.label.trim());
      }
    });
    return messages;
  }, [existingLabels, items, sections]);

  const readyRows = items.filter((row) => row.label.trim());
  const canAdd = !readOnly && readyRows.length > 0 && conflicts.size === 0 && saveState !== "unsaved";
  const availableSections = catalog.filter(
    (section) => !sections.some((current) => sectionKey(current) === sectionKey(section)),
  );

  async function onAdd() {
    const current = recordRef.current;
    if (!current || !canAdd) return;
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    const saved = await persistDraft(items, sections);
    if (saved === false) return;
    setBusy(true);
    setStoreError(null);
    const result = await addPaintScheduleDraftToSubmittal({
      projectId,
      draft: recordRef.current ?? current,
      userId: user?.id ?? null,
    });
    setBusy(false);
    if (result.error) {
      setStoreError(result.error);
      return;
    }
    const show = result.addedIds.join(",");
    navigate(`${paintPath}?show=${encodeURIComponent(show)}`);
  }

  async function onDiscard() {
    const current = recordRef.current;
    if (!current) return;
    setBusy(true);
    const error = await discardPaintScheduleDraft(current);
    setBusy(false);
    if (error) {
      setStoreError(error.message);
      return;
    }
    navigate(paintPath);
  }

  async function onPickFile(file: File | null) {
    if (!file || readOnly) return;
    const open = await loadOpenPaintScheduleDraft(projectId);
    if (open.error) {
      setStoreError(open.error.message);
      return;
    }
    if (open.draft) {
      const replace = window.confirm("An unfinished import is already open. Discard it and start a new import?");
      if (!replace) {
        await applyRecord(open.draft);
        return;
      }
      const discardError = await discardPaintScheduleDraft(open.draft);
      if (discardError) {
        setStoreError(discardError.message);
        return;
      }
    }
    await startFromFile(file);
  }

  return (
    <div className="paint-schedule-import-page stack">
      <div className="row-between paint-schedule-import-header">
        <div>
          <p className="muted small">
            <Link to={paintPath}>Paint submittal</Link>
          </p>
          <h2>{readOnly ? "Imported schedule" : "Import schedule"}</h2>
          <p className="muted small">
            {readOnly
              ? "This import was added to the paint submittal. The rows below are a record of that import."
              : "Review the image, pick a product for each row, then add the items to the paint submittal. Drafts save automatically."}
          </p>
        </div>
        <div className="paint-schedule-import-header-actions">
          {!readOnly ? (
            <span className="muted small">
              {saveState === "saving" ? "Saving…" : saveState === "unsaved" ? "Unsaved" : "Saved"}
            </span>
          ) : null}
          <Link className="btn btn-secondary" to={paintPath}>
            Back to submittal
          </Link>
        </div>
      </div>

      {storeError ? <div className="banner banner-error">{storeError}</div> : null}
      {status ? <div className="banner banner-ok">{status}</div> : null}

      {readOnly && completed.length > 1 ? (
        <div className="card paint-schedule-import-history">
          <strong>Imported schedules</strong>
          <ul>
            {completed.map((row) => (
              <li key={row.id}>
                <Link to={`/projects/${projectId}/submittals/paint/imported-schedule/${row.id}`}>
                  {formatImportDate(row.completed_at ?? row.updated_at)}
                </Link>
                {record?.id === row.id ? <span className="muted small"> · viewing</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {!record && !readOnly ? (
        <section
          className="card paint-schedule-import-drop"
          onDragOver={(e) => {
            if (!Array.from(e.dataTransfer.types).includes("Files")) return;
            e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            const file =
              imageFileFromDataTransfer(e.dataTransfer) ??
              Array.from(e.dataTransfer.files).find((item) => item.type.startsWith("image/")) ??
              null;
            void onPickFile(file);
          }}
          onPaste={(e) => {
            const file = imageFileFromDataTransfer(e.clipboardData);
            if (!file) return;
            e.preventDefault();
            void onPickFile(file);
          }}
        >
          <p>Paste, drop, or choose one schedule image.</p>
          <div className="paint-schedule-import-header-actions">
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => fileRef.current?.click()}>
              Choose image
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => {
                void imageFileFromClipboard()
                  .then((file) => onPickFile(file))
                  .catch((e: unknown) => setStoreError(e instanceof Error ? e.message : "Could not read the clipboard."));
              }}
            >
              Paste image
            </button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => void onPickFile(e.target.files?.[0] ?? null)}
          />
        </section>
      ) : null}

      {readOnly && !record && !storeError ? (
        <div className="card">
          <p>No imported schedule has been added yet.</p>
        </div>
      ) : null}

      {record ? (
        <div className="paint-schedule-import-body">
          <div className="paint-import-preview-image-col">
            {imagePreviewNote ? (
              <p className="muted small">{imagePreviewNote}</p>
            ) : imageUrl ? (
              <PaintImportMagnifier
                src={imageUrl}
                alt="Imported paint schedule"
                onError={() => {
                  replaceImageUrl(null);
                  setImagePreviewNote(
                    "This image type cannot be shown in the browser. The extracted rows are still available to review.",
                  );
                }}
              />
            ) : (
              <p className="muted small">The schedule image is not available.</p>
            )}
          </div>
          <div className="paint-import-preview-table-col">
            {!readOnly && selected.length ? (
              <div className="paint-import-preview-bar">
                <span>{selected.length} selected</span>
                <div className="paint-import-preview-menu-anchor">
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => setMoveOpen((open) => !open)}>
                    Move to…
                  </button>
                  {moveOpen ? (
                    <div className="paint-import-preview-menu">
                      {sections.map((section, index) => (
                        <button
                          key={`move-${section}-${index}`}
                          type="button"
                          onClick={() => {
                            pushUndo();
                            const ids = new Set(selected);
                            updateItems(items.map((row) => (ids.has(row.id) ? { ...row, specIndex: index } : row)));
                            setMoveOpen(false);
                          }}
                        >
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
                        <button
                          key={`copy-${section}-${index}`}
                          type="button"
                          onClick={() => {
                            pushUndo();
                            const picked = items.filter((row) => selected.includes(row.id));
                            updateItems([
                              ...items,
                              ...picked.map((row) => ({ ...row, id: crypto.randomUUID(), specIndex: index })),
                            ]);
                            setCopyOpen(false);
                          }}
                        >
                          {paintSpecSectionShortLabel(section, section)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => {
                    pushUndo();
                    const ids = new Set(selected);
                    updateItems(items.filter((row) => !ids.has(row.id)));
                    setSelected([]);
                  }}
                >
                  Remove
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  disabled={!undoStack.length}
                  onClick={() => {
                    const previous = undoStack[undoStack.length - 1];
                    if (!previous) return;
                    setUndoStack((prev) => prev.slice(0, -1));
                    setItems(previous.items);
                    setSections(previous.sections);
                    queueSave(previous.items, previous.sections);
                  }}
                >
                  Undo
                </button>
              </div>
            ) : null}

            {sections.map((section, specIndex) => {
              const sectionRows = items.filter((row) => row.specIndex === specIndex);
              return (
                <section
                  key={`${section}-${specIndex}`}
                  className={`paint-import-preview-group${dragRowId ? " is-drop" : ""}`}
                  onDragOver={(e) => {
                    if (!dragRowId || readOnly) return;
                    e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (!dragRowId || readOnly) return;
                    const row = items.find((item) => item.id === dragRowId);
                    setDragRowId(null);
                    if (!row || row.specIndex === specIndex) return;
                    pushUndo();
                    updateItems(items.map((item) => (item.id === row.id ? { ...item, specIndex } : item)));
                  }}
                >
                  <div className="paint-import-preview-group-head">
                    <strong>
                      {specIndex === 0 ? "Primary" : paintSpecSectionShortLabel(section)} · {section}
                    </strong>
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
                            {!readOnly ? <th className="paint-import-preview-check-col" /> : null}
                            {!readOnly ? <th /> : null}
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
                              {!readOnly ? (
                                <td className="paint-import-preview-check-col">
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
                              ) : null}
                              {!readOnly ? (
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
                              ) : null}
                              <td data-label="Label">
                                {readOnly ? (
                                  row.label
                                ) : (
                                  <input
                                    value={row.label}
                                    onChange={(e) =>
                                      updateItems(items.map((item) => (item.id === row.id ? { ...item, label: e.target.value } : item)))
                                    }
                                  />
                                )}
                                {conflicts.get(row.id) ? <p className="paint-import-preview-error">{conflicts.get(row.id)}</p> : null}
                              </td>
                              <td data-label="Mfr">
                                {readOnly ? (
                                  row.manufacturer
                                ) : (
                                  <input
                                    value={row.manufacturer}
                                    onChange={(e) =>
                                      updateItems(
                                        items.map((item) =>
                                          item.id === row.id ? { ...item, manufacturer: e.target.value } : item,
                                        ),
                                      )
                                    }
                                  />
                                )}
                              </td>
                              <td data-label="Color">
                                {readOnly ? (
                                  row.color
                                ) : (
                                  <input
                                    value={row.color}
                                    onChange={(e) =>
                                      updateItems(items.map((item) => (item.id === row.id ? { ...item, color: e.target.value } : item)))
                                    }
                                  />
                                )}
                              </td>
                              <td data-label="Product">
                                {readOnly ? (
                                  row.product
                                ) : products.length ? (
                                  <PaintProductSelect
                                    value={row.product}
                                    products={products}
                                    ariaLabel={`Product for ${row.label || "row"}`}
                                    emptyLabel="Pick a product"
                                    onChange={(productName, manufacturer) =>
                                      updateItems(
                                        items.map((item) =>
                                          item.id === row.id
                                            ? { ...item, product: productName, manufacturer: manufacturer || item.manufacturer }
                                            : item,
                                        ),
                                      )
                                    }
                                  />
                                ) : (
                                  <input
                                    value={row.product}
                                    placeholder="Pick a product"
                                    onChange={(e) =>
                                      updateItems(
                                        items.map((item) => (item.id === row.id ? { ...item, product: e.target.value } : item)),
                                      )
                                    }
                                  />
                                )}
                              </td>
                              <td data-label="Sheen">
                                {readOnly ? (
                                  row.sheen
                                ) : (
                                  <input
                                    value={row.sheen}
                                    onChange={(e) =>
                                      updateItems(items.map((item) => (item.id === row.id ? { ...item, sheen: e.target.value } : item)))
                                    }
                                  />
                                )}
                              </td>
                              <td data-label="Notes">
                                {readOnly ? (
                                  row.surfaces
                                ) : (
                                  <input
                                    value={row.surfaces}
                                    onChange={(e) =>
                                      updateItems(
                                        items.map((item) => (item.id === row.id ? { ...item, surfaces: e.target.value } : item)),
                                      )
                                    }
                                  />
                                )}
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

            {!readOnly ? (
              <div className="paint-import-preview-add-section">
                <button type="button" className="btn btn-secondary btn-small" onClick={() => setAddOpen((open) => !open)}>
                  + Add spec section
                </button>
                {addOpen ? (
                  <div className="paint-import-preview-menu">
                    {availableSections.length ? (
                      availableSections.map((section) => (
                        <button
                          key={section}
                          type="button"
                          onClick={() => {
                            if (sections.some((current) => sectionKey(current) === sectionKey(section))) return;
                            pushUndo();
                            updateSections([...sections, section]);
                            setAddOpen(false);
                          }}
                        >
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

            <div className="paint-import-preview-actions">
              {readOnly ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const ids = items.map((item) => item.id).join(",");
                    navigate(`${paintPath}?show=${encodeURIComponent(ids)}`);
                  }}
                >
                  Show in list
                </button>
              ) : (
                <>
                  <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setDiscardOpen(true)}>
                    Discard
                  </button>
                  <button type="button" className="btn btn-primary" disabled={!canAdd || busy} onClick={() => void onAdd()}>
                    Add {readyRows.length} item{readyRows.length === 1 ? "" : "s"} to submittal
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {discardOpen ? (
        <div className="paint-import-discard" role="alertdialog" aria-labelledby="paint-schedule-discard-title">
          <p id="paint-schedule-discard-title">Discard this import and delete its image?</p>
          <div className="paint-import-preview-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setDiscardOpen(false)}>
              Keep editing
            </button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void onDiscard()}>
              Discard
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PaintImportedSchedulePage() {
  return <PaintScheduleImportPage view="completed" />;
}
