import { useEffect, useId, useRef, useState } from "react";
import { paintManufacturerFullName } from "../../lib/paintManufacturerName";
import type { SdsPacketType } from "../../lib/sdsPacketPresets";
import { requiredAttachmentsForSection } from "../../lib/sdsPacketRequirements";
import { downloadSdsPdf, parseSdsFilename, removeSdsPdf, uploadSdsPdf } from "../../lib/sdsFileStorage";
import {
  findLibrarySheetByHash,
  isLibrarySheetPath,
  libraryProductGroups,
  libraryProductGroupsMatching,
  listProductSheetLibrary,
  matchingLibrarySheets,
  savePdfToLibrary,
  sha256Hex,
  type LibraryProductGroup,
  type LibrarySheetKind,
  type ProductSheetLibraryRow,
} from "../../lib/productSheetLibrary";
import { downloadProductSheet, searchProductSheets, type ProductSheetHit } from "../../lib/productSheetSearch";
import {
  attachmentPathUsedElsewhere,
  intendedUseHasSelfPriming,
  sanitizeFinishType,
  sectionAttachmentFiles,
  setSelfPrimingNote,
  sharedSdsSheets,
  type SdsAttachmentKind,
  type SharedSdsSheet,
} from "../../lib/sdsSectionModel";
import type { SdsSection } from "../../types/tradeDocuments";
import { SpecSectionSelect } from "../submittals/SpecSectionSelect";
import { AttachmentGroup } from "./AttachmentGroup";

const PRIMARY_ATTACHMENTS: { kind: SdsAttachmentKind; label: string }[] = [
  { kind: "product_data", label: "Product Data / TDS" },
  { kind: "sds", label: "SDS" },
];

const OPTIONAL_ATTACHMENTS: { kind: SdsAttachmentKind; label: string; chip: string }[] = [
  { kind: "warranty", label: "Warranty", chip: "Warranty" },
  { kind: "leed_hpd", label: "LEED / HPD / EPD", chip: "LEED / HPD / EPD" },
  { kind: "test_report", label: "Test report", chip: "Test report" },
  { kind: "maintenance", label: "Maintenance data", chip: "Maintenance data" },
];

type Props = {
  mode: "add" | "edit";
  section: SdsSection;
  projectId: string;
  packetType: SdsPacketType;
  /** Other products in this package, so an SDS already uploaded can be reused. */
  packageSections?: SdsSection[];
  showSelfPriming?: boolean;
  onSave: (section: SdsSection) => void;
  onClose: () => void;
};

export function SdsSectionEditorModal({
  mode,
  section: initial,
  projectId,
  packetType,
  packageSections = [],
  showSelfPriming = false,
  onSave,
  onClose,
}: Props) {
  const [section, setSection] = useState<SdsSection>({ ...initial });
  const [uploading, setUploading] = useState<string | null>(null);
  const [openedOptional, setOpenedOptional] = useState<Set<SdsAttachmentKind>>(() => new Set());
  const addInputs = useRef<Partial<Record<SdsAttachmentKind, HTMLInputElement | null>>>({});
  const [finding, setFinding] = useState(false);
  const [sheetHits, setSheetHits] = useState<ProductSheetHit[] | null>(null);
  const [sheetNote, setSheetNote] = useState<string | null>(null);
  const [usingUrl, setUsingUrl] = useState<string | null>(null);
  const [attachedUrls, setAttachedUrls] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [libraryRows, setLibraryRows] = useState<ProductSheetLibraryRow[]>([]);
  const [savingLibrary, setSavingLibrary] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [viewingSheetId, setViewingSheetId] = useState<string | null>(null);
  const [tipOpen, setTipOpen] = useState(false);
  const tipId = useId();
  const requiredKinds = new Set(requiredAttachmentsForSection(section, packetType));
  const title = mode === "add" ? "Add section" : "Edit section";
  const libraryMatches = matchingLibrarySheets(libraryRows, {
    manufacturer: section.manufacturer,
    product: section.product,
    finish_type: section.finish_type,
  });
  const libraryProducts = libraryProductGroupsMatching(libraryProductGroups(libraryRows), libraryQuery);

  useEffect(() => {
    let cancelled = false;
    void listProductSheetLibrary()
      .then((rows) => {
        if (!cancelled) setLibraryRows(rows);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load the sheet library.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function storedOrUploaded(kind: SdsAttachmentKind, file: File, storagePath?: string) {
    if (kind === "product_data" || kind === "sds") {
      const existing = await findLibrarySheetByHash(await sha256Hex(new Uint8Array(await file.arrayBuffer())));
      if (existing) return { path: existing.storage_path, filename: existing.filename || file.name };
    }
    return uploadSdsPdf(projectId, section.id, kind, file, storagePath);
  }

  function patch(patch: Partial<SdsSection>) {
    setSection((s) => ({ ...s, ...patch }));
  }

  function kindBusy(kind: SdsAttachmentKind): boolean {
    return uploading?.startsWith(`${kind}|`) ?? false;
  }

  function kindReplacingIndex(kind: SdsAttachmentKind): number | null {
    if (!uploading?.startsWith(`${kind}|`)) return null;
    const rest = uploading.slice(kind.length + 1);
    if (rest === "add") return null;
    const index = Number(rest);
    return Number.isInteger(index) ? index : null;
  }

  async function addFiles(kind: SdsAttachmentKind, incoming: File[], applyName: boolean) {
    const pdfs = incoming.filter((file) => file.name.toLowerCase().endsWith(".pdf"));
    if (!pdfs.length) return false;
    const existing = sectionAttachmentFiles(section, kind);
    setUploading(`${kind}|add`);
    setError(null);
    const uploaded: { path: string; filename: string }[] = [];
    try {
      for (let i = 0; i < pdfs.length; i++) {
        const file = pdfs[i]!;
        const storagePath =
          existing.length + i === 0 ? undefined : `${projectId}/${section.id}/${kind}-${crypto.randomUUID()}.pdf`;
        uploaded.push(await storedOrUploaded(kind, file, storagePath));
      }
      const fillNames =
        applyName &&
        existing.length === 0 &&
        !section.manufacturer.trim() &&
        !section.product.trim();
      const meta = fillNames ? parseSdsFilename(pdfs[0]!.name) : null;
      setSection({
        ...section,
        attachments: { ...section.attachments, [kind]: [...existing, ...uploaded] },
        ...(meta?.manufacturer ? { manufacturer: meta.manufacturer } : {}),
        ...(meta?.product ? { product: meta.product } : {}),
        ...(meta?.finish_type ? { finish_type: meta.finish_type } : {}),
      });
    } catch (e) {
      if (uploaded.length) {
        setSection({
          ...section,
          attachments: { ...section.attachments, [kind]: [...existing, ...uploaded] },
        });
      }
      setError(e instanceof Error ? e.message : "Upload failed");
      return false;
    } finally {
      setUploading(null);
    }
    return true;
  }

  async function replaceFile(kind: SdsAttachmentKind, index: number, file: File) {
    if (!file.name.toLowerCase().endsWith(".pdf")) return false;
    const files = sectionAttachmentFiles(section, kind);
    const existing = files[index];
    if (!existing) return false;
    setUploading(`${kind}|${index}`);
    setError(null);
    try {
      const storagePath =
        isLibrarySheetPath(existing.path) || attachmentPathUsedElsewhere(packageSections, section.id, existing.path)
          ? `${projectId}/${section.id}/${kind}-${crypto.randomUUID()}.pdf`
          : existing.path;
      const uploaded = await storedOrUploaded(kind, file, storagePath);
      const nextFiles = [...files];
      nextFiles[index] = uploaded;
      setSection({
        ...section,
        attachments: { ...section.attachments, [kind]: nextFiles },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
      return false;
    } finally {
      setUploading(null);
    }
    return true;
  }

  async function removeFile(kind: SdsAttachmentKind, index: number) {
    const files = sectionAttachmentFiles(section, kind);
    const target = files[index];
    if (!target) return;
    const shared = attachmentPathUsedElsewhere(packageSections, section.id, target.path);
    try {
      if (target.path && !shared && !isLibrarySheetPath(target.path)) await removeSdsPdf(target.path);
    } catch {
      /* ignore */
    }
    const next = files.filter((_, fileIndex) => fileIndex !== index);
    const attachments = { ...section.attachments };
    if (next.length) attachments[kind] = next;
    else delete attachments[kind];
    patch({ attachments });
    if (!next.length) {
      setOpenedOptional((open) => {
        if (!open.has(kind)) return open;
        const copy = new Set(open);
        copy.delete(kind);
        return copy;
      });
    }
  }

  function openOptional(kind: SdsAttachmentKind) {
    setOpenedOptional((open) => {
      if (open.has(kind)) return open;
      const copy = new Set(open);
      copy.add(kind);
      return copy;
    });
    addInputs.current[kind]?.click();
  }

  const sdsFiles = sectionAttachmentFiles(section, "sds");
  const sdsShares = sharedSdsSheets(packageSections, section.id, sdsFiles);
  const sharedSdsPaths = new Set(
    sdsFiles.map((file) => file.path.trim()).filter((path) => attachmentPathUsedElsewhere(packageSections, section.id, path)),
  );

  function useLibrarySheet(row: ProductSheetLibraryRow) {
    const existing = sectionAttachmentFiles(section, row.kind);
    if (existing.some((file) => file.path.trim() === row.storage_path)) return;
    setSection({
      ...section,
      manufacturer: section.manufacturer.trim() || row.manufacturer,
      product: section.product.trim() || row.product,
      finish_type: section.finish_type.trim() || row.finish_type,
      attachments: {
        ...section.attachments,
        [row.kind]: [...existing, { path: row.storage_path, filename: row.filename }],
      },
    });
  }

  function openLibrary() {
    setLibraryQuery([section.manufacturer, section.product, section.finish_type].filter((part) => part.trim()).join(" "));
    setLibraryOpen(true);
  }

  function useLibraryProduct(group: LibraryProductGroup) {
    setSection((current) => {
      let next: SdsSection = {
        ...current,
        manufacturer: group.manufacturer || current.manufacturer,
        product: group.product || current.product,
        finish_type: group.finish_type || current.finish_type,
      };
      for (const row of group.sheets) {
        const existing = sectionAttachmentFiles(next, row.kind);
        if (existing.some((file) => file.path.trim() === row.storage_path)) continue;
        next = {
          ...next,
          attachments: {
            ...next.attachments,
            [row.kind]: [...existing, { path: row.storage_path, filename: row.filename }],
          },
        };
      }
      return next;
    });
    setLibraryOpen(false);
  }

  async function viewLibrarySheet(row: ProductSheetLibraryRow) {
    if (viewingSheetId) return;
    setViewingSheetId(row.id);
    setError(null);
    try {
      const bytes = await downloadSdsPdf(row.storage_path);
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/pdf" }));
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open that sheet.");
    } finally {
      setViewingSheetId(null);
    }
  }

  async function saveAttachmentToLibrary(kind: LibrarySheetKind, index: number) {
    const current = sectionAttachmentFiles(section, kind)[index];
    if (!current || isLibrarySheetPath(current.path)) return;
    if (!section.manufacturer.trim() && !section.product.trim()) {
      setError("Enter a manufacturer or product before saving this sheet.");
      return;
    }
    setSavingLibrary(`${kind}:${index}`);
    setError(null);
    try {
      const row = await savePdfToLibrary({
        bytes: await downloadSdsPdf(current.path),
        filename: current.filename,
        kind,
        manufacturer: section.manufacturer,
        product: section.product,
        finish_type: section.finish_type,
      });
      setLibraryRows((rows) => (rows.some((item) => item.id === row.id) ? rows : [...rows, row]));
      setSection((currentSection) => {
        const files = sectionAttachmentFiles(currentSection, kind);
        const next = files.map((file, fileIndex) =>
          fileIndex === index ? { path: row.storage_path, filename: row.filename || file.filename } : file,
        );
        return { ...currentSection, attachments: { ...currentSection.attachments, [kind]: next } };
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this sheet to the library.");
    } finally {
      setSavingLibrary(null);
    }
  }

  function libraryFileExtra(kind: LibrarySheetKind, file: { path: string }, index: number) {
    if (isLibrarySheetPath(file.path)) {
      return <span className="sds-attach-shared">Library</span>;
    }
    const busy = savingLibrary === `${kind}:${index}`;
    return (
      <button
        type="button"
        className="btn btn-secondary btn-small"
        disabled={busy || Boolean(uploading)}
        onClick={() => void saveAttachmentToLibrary(kind, index)}
      >
        {busy ? "Saving…" : "Save to library"}
      </button>
    );
  }

  function useSharedSds(sheet: SharedSdsSheet) {
    const existing = sectionAttachmentFiles(section, "sds");
    if (existing.some((file) => file.path.trim() === sheet.path)) return;
    setSection({
      ...section,
      attachments: {
        ...section.attachments,
        sds: [...existing, { path: sheet.path, filename: sheet.filename }],
      },
    });
  }

  const canSearch = Boolean(section.manufacturer.trim() || section.product.trim());

  async function findSheets() {
    if (!canSearch || finding || usingUrl) return;
    setFinding(true);
    setError(null);
    setSheetNote(null);
    setSheetHits(null);
    setAttachedUrls([]);
    try {
      const results = await searchProductSheets({
        manufacturer: section.manufacturer,
        product: section.product,
        finish: section.finish_type,
        color: section.color,
      });
      setSheetHits(results);
      setSheetNote(
        results.length
          ? "Confirm the sheet matches this product before attaching it."
          : "No downloadable PDF turned up. Upload the file in a slot below.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "AI search failed");
    } finally {
      setFinding(false);
    }
  }

  async function useSheet(hit: ProductSheetHit) {
    if (usingUrl || attachedUrls.includes(hit.url)) return;
    setUsingUrl(hit.url);
    setError(null);
    try {
      const file = await downloadProductSheet(hit);
      const attached = await addFiles(hit.kind, [file], false);
      if (attached) setAttachedUrls((urls) => [...urls, hit.url]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not attach that PDF.");
    } finally {
      setUsingUrl(null);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal card sds-section-editor"
        role="dialog"
        aria-labelledby="sds-section-editor-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sds-section-editor-header">
          <div className="sds-section-editor-header-row">
            <h3 id="sds-section-editor-title">{title}</h3>
            <div className="sds-section-editor-packet-meta">
              <span className="muted small sds-section-editor-packet-type">{packetType}</span>
              <div className="sds-filename-tip">
                <button
                  type="button"
                  className="sds-filename-tip-btn"
                  aria-label="File naming convention"
                  aria-expanded={tipOpen}
                  aria-controls={tipId}
                  onClick={() => setTipOpen((open) => !open)}
                >
                  ⓘ
                </button>
                {tipOpen && (
                  <div id={tipId} className="sds-filename-tip-popover" role="note">
                    Name files like{" "}
                    <code>PPG - Speedhide - Eggshell.pdf</code> or{" "}
                    <code>PPG - Speedhide - Eggshell - SDS.pdf</code> — the finish field stays{" "}
                    <strong>Eggshell</strong> (attachment type comes from the slot you use).
                  </div>
                )}
              </div>
            </div>
          </div>
          <p className="muted small sds-section-editor-intro">
            Attach one or more PDFs per type. Drop them on a card or use Add file.
          </p>
        </header>

        <div className="sds-section-editor-body stack">
          {error && <div className="banner banner-error">{error}</div>}
          <div className="grid-2">
            <label className="grid-span-2">
              Spec section
              <SpecSectionSelect
                value={section.spec_section}
                onChange={(spec_section) => patch({ spec_section })}
              />
            </label>
            <label>
              Manufacturer
              <input
                value={paintManufacturerFullName(section.manufacturer)}
                onChange={(e) => patch({ manufacturer: e.target.value })}
              />
            </label>
            <div className="sds-product-library-field">
              <label>
                Product
                <input value={section.product} onChange={(e) => patch({ product: e.target.value })} />
              </label>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                data-help="section-library"
                onClick={openLibrary}
              >
                Library
              </button>
            </div>
            <label>
              Finish / Type
              <input
                value={section.finish_type}
                onChange={(e) => patch({ finish_type: e.target.value })}
                placeholder="Eggshell, Type II Vinyl, Class A…"
              />
            </label>
            <label>
              System / Material
              <input
                value={section.system_material}
                onChange={(e) => patch({ system_material: e.target.value })}
                placeholder="Interior Paint, Vinyl Wallcovering…"
              />
            </label>
            <label>
              Color / Pattern / Finish
              <input value={section.color} onChange={(e) => patch({ color: e.target.value })} />
            </label>
            {section.category === "Wallcovering" ? (
              <label>
                Size
                <input
                  value={section.size}
                  onChange={(e) => patch({ size: e.target.value })}
                  placeholder={'54"'}
                />
              </label>
            ) : null}
            <label className="grid-span-2">
              Notes / intended use
              <textarea
                className="sds-notes-input"
                value={section.intended_use}
                onChange={(e) => patch({ intended_use: e.target.value })}
                rows={4}
                placeholder="Optional — press Enter for a new line. TDS/SDS attachments are listed separately."
              />
            </label>
            {showSelfPriming ? (
              <label className="check sds-self-prime">
                <input
                  type="checkbox"
                  checked={intendedUseHasSelfPriming(section.intended_use)}
                  onChange={(event) =>
                    patch({ intended_use: setSelfPrimingNote(section.intended_use, event.target.checked) })
                  }
                />
                Self-priming
              </label>
            ) : null}
          </div>

          <div className="stack sds-attachments-block">
            <div className="sds-attachments-head">
              <h4 className="sds-attachments-heading">Attachments</h4>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                disabled={!canSearch || finding || Boolean(usingUrl)}
                title={canSearch ? "Search for this product’s PDS and SDS" : "Enter a manufacturer or product first."}
                onClick={() => void findSheets()}
              >
                {finding ? "Searching…" : "Find PDS / SDS"}
              </button>
            </div>
            {sheetNote ? <p className="muted small sds-sheet-note">{sheetNote}</p> : null}
            {sheetHits && sheetHits.length > 0 ? (
              <ul className="sds-sheet-results">
                {sheetHits.map((hit) => {
                  const attached = attachedUrls.includes(hit.url);
                  return (
                    <li key={hit.url} className="sds-sheet-result">
                      <div className="sds-sheet-result-copy">
                        <strong>{hit.kind === "sds" ? "SDS" : "Product Data"}</strong>
                        <span>{hit.title}</span>
                        <a href={hit.url} target="_blank" rel="noreferrer">
                          {hit.source || hit.url}
                        </a>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        disabled={attached || usingUrl === hit.url || Boolean(uploading)}
                        onClick={() => void useSheet(hit)}
                      >
                        {attached ? "Attached" : usingUrl === hit.url ? "Attaching…" : "Use this"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {libraryMatches.length > 0 ? (
              <div className="sds-share-sheets">
                <p className="sds-share-sheets-label">Saved sheets</p>
                <ul>
                  {libraryMatches.map((row) => {
                    const attached = sectionAttachmentFiles(section, row.kind).some(
                      (file) => file.path.trim() === row.storage_path,
                    );
                    const label = [row.manufacturer, row.product, row.finish_type].filter(Boolean).join(" · ");
                    return (
                      <li key={row.id} className="sds-share-sheet">
                        <div className="sds-share-sheet-copy">
                          <span className="sds-share-sheet-name" title={row.filename}>
                            {row.kind === "sds" ? "SDS" : "Product Data"}
                            {label ? ` · ${label}` : ""}
                          </span>
                          <span className="sds-share-sheet-product">{row.filename}</span>
                        </div>
                        <button
                          type="button"
                          className="btn btn-secondary btn-small"
                          disabled={attached}
                          onClick={() => useLibrarySheet(row)}
                        >
                          {attached ? "Attached" : "Use this"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            <div className="sds-attachment-stack">
              {PRIMARY_ATTACHMENTS.map(({ kind, label }) => (
                <AttachmentGroup
                  key={kind}
                  label={label}
                  files={sectionAttachmentFiles(section, kind)}
                  required={requiredKinds.has(kind)}
                  busy={kindBusy(kind)}
                  replacingIndex={kindReplacingIndex(kind)}
                  sharedPaths={kind === "sds" ? sharedSdsPaths : undefined}
                  fileExtra={
                    kind === "product_data" || kind === "sds"
                      ? (file, index) => libraryFileExtra(kind, file, index)
                      : undefined
                  }
                  onAdd={(files) => void addFiles(kind, files, true)}
                  onReplace={(index, file) => void replaceFile(kind, index, file)}
                  onRemove={(index) => void removeFile(kind, index)}
                >
                  {kind === "sds" && sdsShares.length > 0 ? (
                    <div className="sds-share-sheets">
                      <p className="sds-share-sheets-label">Use an SDS already in this packet</p>
                      <ul>
                        {sdsShares.map((sheet) => (
                          <li key={sheet.path} className="sds-share-sheet">
                            <div className="sds-share-sheet-copy">
                              <span className="sds-share-sheet-name" title={sheet.filename}>
                                {sheet.filename}
                              </span>
                              <span className="sds-share-sheet-product">On {sheet.product}</span>
                            </div>
                            <button
                              type="button"
                              className="btn btn-secondary btn-small"
                              onClick={() => useSharedSds(sheet)}
                            >
                              Use on this product
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </AttachmentGroup>
              ))}
              <div className="sds-other-docs">
                <p className="sds-other-docs-label">Other documents</p>
                {OPTIONAL_ATTACHMENTS.filter(
                  ({ kind }) => sectionAttachmentFiles(section, kind).length > 0 || openedOptional.has(kind),
                ).map(({ kind, label }) => (
                  <AttachmentGroup
                    key={kind}
                    label={label}
                    files={sectionAttachmentFiles(section, kind)}
                    required={requiredKinds.has(kind)}
                    busy={kindBusy(kind)}
                    replacingIndex={kindReplacingIndex(kind)}
                    onAdd={(files) => void addFiles(kind, files, true)}
                    onReplace={(index, file) => void replaceFile(kind, index, file)}
                    onRemove={(index) => void removeFile(kind, index)}
                  />
                ))}
                {OPTIONAL_ATTACHMENTS.map(({ kind }) => (
                  <input
                    key={`${kind}-pick`}
                    ref={(node) => {
                      addInputs.current[kind] = node;
                    }}
                    type="file"
                    accept="application/pdf"
                    multiple
                    className="sr-only"
                    onChange={(event) => {
                      const picked = [...(event.target.files ?? [])];
                      event.target.value = "";
                      if (picked.length) void addFiles(kind, picked, true);
                    }}
                  />
                ))}
                {OPTIONAL_ATTACHMENTS.some(
                  ({ kind }) => sectionAttachmentFiles(section, kind).length === 0 && !openedOptional.has(kind),
                ) ? (
                  <div className="sds-attachment-chips">
                    {OPTIONAL_ATTACHMENTS.filter(
                      ({ kind }) => sectionAttachmentFiles(section, kind).length === 0 && !openedOptional.has(kind),
                    ).map(({ kind, chip }) => (
                      <button
                        key={kind}
                        type="button"
                        className="sds-attachment-chip"
                        onClick={() => openOptional(kind)}
                      >
                        + {chip}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <footer className="sds-section-editor-footer">
          <span className="sds-section-editor-footer-status" aria-live="polite" />
          <div className="row-gap wrap sds-section-editor-footer-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const next = {
                  ...section,
                  manufacturer: paintManufacturerFullName(section.manufacturer),
                  finish_type: sanitizeFinishType(section.finish_type),
                };
                const kept = new Set(
                  (["product_data", "sds"] as const).flatMap((kind) =>
                    sectionAttachmentFiles(next, kind).map((file) => file.path.trim()),
                  ),
                );
                void Promise.all(
                  (["product_data", "sds"] as const).flatMap((kind) =>
                    sectionAttachmentFiles(initial, kind).map(async (file) => {
                      const path = file.path.trim();
                      if (!path || kept.has(path) || isLibrarySheetPath(path)) return;
                      if (attachmentPathUsedElsewhere(packageSections, section.id, path)) return;
                      await removeSdsPdf(path).catch(() => undefined);
                    }),
                  ),
                ).finally(() => onSave(next));
              }}
            >
              Save section
            </button>
          </div>
        </footer>
      </div>
      {libraryOpen ? (
        <div
          className="modal-backdrop sds-library-backdrop"
          role="presentation"
          onClick={(event) => {
            event.stopPropagation();
            setLibraryOpen(false);
          }}
        >
          <div
            className="modal card sds-library-picker"
            role="dialog"
            aria-labelledby="sds-library-picker-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="sds-library-picker-header">
              <h3 id="sds-library-picker-title">Library</h3>
              <p className="muted small">View a saved product, then select it for this section.</p>
            </header>
            {error ? <div className="banner banner-error">{error}</div> : null}
            <label className="sds-library-picker-search">
              Search
              <input
                value={libraryQuery}
                onChange={(event) => setLibraryQuery(event.target.value)}
                placeholder="Manufacturer, product, or finish"
                autoFocus
              />
            </label>
            {libraryRows.length === 0 ? (
              <p className="muted small">No saved sheets yet. Attach a PDF on a section and use Save to library.</p>
            ) : libraryProducts.length === 0 ? (
              <p className="muted small">No library products match that search.</p>
            ) : (
              <ul className="sds-library-picker-list">
                {libraryProducts.map((group) => {
                  const title = [group.manufacturer, group.product, group.finish_type].filter(Boolean).join(" · ");
                  return (
                    <li key={group.key} className="sds-library-picker-row">
                      <div className="sds-library-picker-copy">
                        <strong>{title || "Untitled product"}</strong>
                        <div className="sds-library-picker-sheets">
                          {group.sheets.map((sheet) => (
                            <button
                              key={sheet.id}
                              type="button"
                              className="btn btn-ghost btn-small"
                              disabled={viewingSheetId === sheet.id}
                              onClick={() => void viewLibrarySheet(sheet)}
                            >
                              {viewingSheetId === sheet.id
                                ? "Opening…"
                                : sheet.kind === "sds"
                                  ? "View SDS"
                                  : "View product data"}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={() => useLibraryProduct(group)}
                      >
                        Select
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <footer className="sds-library-picker-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setLibraryOpen(false)}>
                Close
              </button>
            </footer>
          </div>
        </div>
      ) : null}
    </div>
  );
}
