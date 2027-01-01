import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../contexts/AuthContext";
import {
  catalogVocForSheen,
  loadPaintCatalogSettingsDraft,
  paintProductIsHidden,
  paintProductSelectLabel,
  saveHiddenPaintProductNames,
  defaultOwnManufacturer,
  paintProductSheetManufacturer,
  savePaintProductManufacturer,
  savePaintProductPrimer,
  savePaintProductSheenVoc,
  savePaintProductTopcoat,
  savePaintProductVoc,
  type PaintProduct,
} from "../../lib/paintCatalog";
import { paintManufacturerFullName } from "../../lib/paintManufacturerName";
import {
  librarySheetsForCatalogProduct,
  listProductSheetLibrary,
  removeLibrarySheet,
  savePdfToLibrary,
  type LibrarySheetKind,
  type ProductSheetLibraryRow,
} from "../../lib/productSheetLibrary";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import type { SettingsSectionBindings } from "./settingsSectionTypes";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
import { ProductPicker, type ProductPickerOption } from "./ProductPicker";

function productSheenSlots(product: PaintProduct): string[] {
  const sheens = (product.sheens ?? []).map((s) => s.trim()).filter(Boolean);
  return sheens.length ? sheens : [""];
}

function sheenSlotLabel(sheen: string): string {
  return sheen.trim() || "All sheens";
}

/** Named sheens get both sheets. A blank last row is the one SDS that covers every sheen. */
function catalogSheetRows(product: PaintProduct): { sheen: string; productData: boolean }[] {
  const named = productSheenSlots(product).filter(Boolean);
  if (!named.length) return [{ sheen: "", productData: true }];
  return [...named.map((sheen) => ({ sheen, productData: true })), { sheen: "", productData: false }];
}

function csvCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function sheetsForFinish(
  rows: ProductSheetLibraryRow[],
  product: PaintProduct,
  kind: LibrarySheetKind,
  finish: string,
): ProductSheetLibraryRow[] {
  const target = finish.trim().toLowerCase();
  return librarySheetsForCatalogProduct(rows, product).filter(
    (sheet) => sheet.kind === kind && sheet.finish_type.trim().toLowerCase() === target,
  );
}

function sheetNames(
  rows: ProductSheetLibraryRow[],
  product: PaintProduct,
  kind: LibrarySheetKind,
  finish: string,
): string {
  return sheetsForFinish(rows, product, kind, finish)
    .map((sheet) => sheet.filename.trim() || "PDF")
    .join("; ");
}

function downloadPaintProductsCsv(
  products: PaintProduct[],
  hiddenProducts: string[],
  libraryRows: ProductSheetLibraryRow[],
): void {
  const headers = [
    "Product",
    "Manufacturer",
    "Sheen",
    "Primer",
    "VOC",
    "Hidden",
    "Product data",
    "SDS",
  ];
  const body = products.flatMap((product) =>
    catalogSheetRows(product).map((slot) => [
      product.product.trim(),
      product.manufacturer.trim(),
      sheenSlotLabel(slot.sheen),
      product.is_primer ? "Yes" : "",
      slot.sheen || !productSheenSlots(product).some(Boolean)
        ? catalogVocForSheen(product, slot.sheen)
        : "",
      paintProductIsHidden(product.product, hiddenProducts) ? "Yes" : "",
      slot.productData ? sheetNames(libraryRows, product, "product_data", slot.sheen) : "",
      sheetNames(libraryRows, product, "sds", slot.sheen),
    ]),
  );
  const csv = [headers, ...body].map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "paint-products.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function toggleHiddenName(list: string[], productName: string, hidden: boolean): string[] {
  const name = productName.trim();
  const key = name.toLowerCase();
  const without = list.filter((item) => item.trim().toLowerCase() !== key);
  return hidden && name ? [...without, name] : without;
}

function sheetBusyKey(product: PaintProduct, kind: LibrarySheetKind, finish: string): string {
  return `${product.manufacturer}\n${product.product}\n${kind}\n${finish.trim().toLowerCase()}`;
}

function productRowKey(product: PaintProduct, index: number): string {
  return `${index}\n${product.manufacturer}\n${product.product}`;
}

function catalogPickerVendor(product: PaintProduct): string {
  return product.category?.trim() || product.manufacturer.trim();
}

function catalogPickerOptions(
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

function sheetCoverage(product: PaintProduct, rows: ProductSheetLibraryRow[]) {
  const slots = catalogSheetRows(product);
  const named = slots.filter((slot) => slot.sheen);
  const dataSlots = slots.filter((slot) => slot.productData);
  const sdsSlots = named.length ? named : slots;
  const sharedSds = named.length > 0 && sheetsForFinish(rows, product, "sds", "").length > 0;
  const has = (kind: LibrarySheetKind, finish: string) => sheetsForFinish(rows, product, kind, finish).length > 0;
  return {
    dataHave: dataSlots.filter((slot) => has("product_data", slot.sheen)).length,
    dataTotal: dataSlots.length,
    sdsHave: sdsSlots.filter((slot) => has("sds", slot.sheen) || (Boolean(slot.sheen) && sharedSds)).length,
    sdsTotal: sdsSlots.length,
  };
}

function productMissingPdf(product: PaintProduct, rows: ProductSheetLibraryRow[]): boolean {
  const coverage = sheetCoverage(product, rows);
  return coverage.dataHave < coverage.dataTotal || coverage.sdsHave < coverage.sdsTotal;
}

const VENDOR_ORDER = ["PPG", "SW", "BM", "DE", "BEHR", "Vista"];

function vendorOptions(products: PaintProduct[]): string[] {
  const seen = new Map<string, string>();
  for (const product of products) {
    const name = product.manufacturer.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!seen.has(key)) seen.set(key, name);
  }
  const rank = (name: string) => {
    const index = VENDOR_ORDER.findIndex((item) => item.toLowerCase() === name.toLowerCase());
    return index === -1 ? VENDOR_ORDER.length : index;
  };
  return [...seen.values()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

function PdfFileIcon() {
  return (
    <svg className="paint-catalog-pdf-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        fill="currentColor"
        d="M3.2 1.2h6.1L13 4.9V14a.8.8 0 0 1-.8.8H3.2a.8.8 0 0 1-.8-.8V2a.8.8 0 0 1 .8-.8zm5.6 1.1v3.1h3.1"
      />
    </svg>
  );
}

function ReplaceIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="1.6" d="M13.2 8a5.2 5.2 0 1 1-1.5-3.6" />
      <path fill="currentColor" d="M11.2 1.6v3.6H7.6" />
    </svg>
  );
}

function RemoveIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="1.6" d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

function ProductSheetCell({
  product,
  kind,
  finish,
  sheets,
  busy,
  disabled,
  onPick,
  onRemove,
}: {
  product: PaintProduct;
  kind: LibrarySheetKind;
  finish: string;
  sheets: ProductSheetLibraryRow[];
  busy: boolean;
  disabled: boolean;
  onPick: (file: File) => void;
  onRemove: (id: string) => void;
}) {
  const sheet = sheetsForFinish(sheets, product, kind, finish)[0];
  const locked = busy || disabled;
  function takeFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file?.name.toLowerCase().endsWith(".pdf")) onPick(file);
  }
  if (!sheet) {
    return (
      <label className={`paint-catalog-add-pdf${locked ? " is-disabled" : ""}`}>
        {busy ? "Saving…" : "+ Add PDF"}
        <input type="file" accept="application/pdf" className="sr-only" disabled={locked} onChange={takeFile} />
      </label>
    );
  }
  const filename = sheet.filename.trim() || "PDF";
  return (
    <div className="paint-catalog-pdf-line">
      <PdfFileIcon />
      <span className="paint-catalog-pdf-name" title={filename}>
        {filename}
      </span>
      <label className={`paint-catalog-icon-btn${locked ? " is-disabled" : ""}`} aria-label="Replace PDF">
        <ReplaceIcon />
        <input type="file" accept="application/pdf" className="sr-only" disabled={locked} onChange={takeFile} />
      </label>
      <button
        type="button"
        className="paint-catalog-icon-btn"
        aria-label="Remove PDF"
        disabled={locked}
        onClick={() => onRemove(sheet.id)}
      >
        <RemoveIcon />
      </button>
    </div>
  );
}

type CatalogTab = "products" | "sheens";

const CATALOG_TABS: { id: CatalogTab; label: string }[] = [
  { id: "products", label: "Products" },
  { id: "sheens", label: "Sheens" },
];

type TrackData = {
  hiddenProducts: string[];
};

function CatalogVocInput({
  product,
  sheen,
  onDraft,
  onCommit,
}: {
  product: PaintProduct;
  sheen: string;
  onDraft: (voc: string) => void;
  onCommit: (voc: string) => void;
}) {
  const finish = sheen.trim();
  return (
    <input
      className="paint-catalog-voc"
      value={catalogVocForSheen(product, sheen)}
      placeholder="g/L"
      aria-label={finish ? `VOC for ${product.product}, ${finish}` : `VOC for ${product.product}`}
      title={product.id ? "VOC in g/L." : "This product is not in Field Tools."}
      disabled={!product.id}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onChange={(e) => onDraft(e.target.value)}
      onBlur={(e) => onCommit(e.target.value)}
    />
  );
}

export function PaintCatalogSettingsSection({
  readOnly = false,
  onDirtyChange,
  onBindActions,
}: SettingsSectionBindings) {
  const { user } = useAuth();
  const [tab, setTab] = useState<CatalogTab>("products");
  const [products, setProducts] = useState<PaintProduct[]>([]);
  const [sheens, setSheens] = useState<string[]>([]);
  const [hiddenProducts, setHiddenProducts] = useState<string[]>([]);
  const [source, setSource] = useState<"field-tools" | "defaults">("field-tools");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [libraryRows, setLibraryRows] = useState<ProductSheetLibraryRow[]>([]);
  const [sheetBusy, setSheetBusy] = useState<string | null>(null);
  const [productQuery, setProductQuery] = useState("");
  const [vendorFilter, setVendorFilter] = useState("");
  const [missingOnly, setMissingOnly] = useState(false);
  const [openProductKeys, setOpenProductKeys] = useState<string[]>([]);
  const [nameTip, setNameTip] = useState<{ name: string; left: number; top: number } | null>(null);
  const nameTipRef = useRef<HTMLSpanElement>(null);
  const trackData = useMemo<TrackData>(() => ({ hiddenProducts }), [hiddenProducts]);
  const ready = !loading && Boolean(user?.id);
  const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(
    trackData,
    ready,
    readOnly ? undefined : onDirtyChange,
  );

  const loadCatalog = useCallback(async (userId: string) => {
    const draft = await loadPaintCatalogSettingsDraft(userId);
    setProducts(draft.products);
    setSheens(draft.sheens);
    setHiddenProducts(draft.hiddenProducts);
    setSource(draft.source);
    setLibraryRows(await listProductSheetLibrary());
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    setLoading(true);
    void loadCatalog(user.id)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load paint catalog"))
      .finally(() => setLoading(false));
  }, [loadCatalog, user?.id]);

  const persist = useCallback(async (): Promise<boolean> => {
    if (!user?.id || readOnly) return false;
    setSaving(true);
    setMessage(null);
    setError(null);
    const err = await saveHiddenPaintProductNames(user.id, hiddenProducts);
    setSaving(false);
    if (err) {
      setError(err);
      return false;
    }
    markSaved();
    setMessage("Hidden products saved. They stay in Field Tools orders but not paint submittals.");
    return true;
  }, [hiddenProducts, markSaved, readOnly, user?.id]);

  useEffect(() => {
    if (!ready || !onBindActions || readOnly) return;
    onBindActions({
      save: persist,
      discard: () => {
        const snapshot = readBaseline();
        if (snapshot) setHiddenProducts(snapshot.hiddenProducts);
      },
      getIsDirty,
    });
  }, [ready, onBindActions, persist, readBaseline, getIsDirty, readOnly]);

  useEffect(() => {
    const el = nameTipRef.current;
    if (!el || typeof el.showPopover !== "function") return;
    try {
      if (nameTip) {
        if (!el.matches(":popover-open")) el.showPopover();
      } else if (el.matches(":popover-open")) {
        el.hidePopover();
      }
    } catch {
      // The label stays in the page when the browser has no popover support.
    }
  }, [nameTip]);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    await persist();
  }

  async function addProductSheet(product: PaintProduct, kind: LibrarySheetKind, finish: string, file: File) {
    const key = sheetBusyKey(product, kind, finish);
    setSheetBusy(key);
    setMessage(null);
    setError(null);
    try {
      const saved = await savePdfToLibrary({
        bytes: new Uint8Array(await file.arrayBuffer()),
        filename: file.name,
        kind,
        manufacturer: paintManufacturerFullName(paintProductSheetManufacturer(product)),
        product: product.product,
        finish_type: finish,
      });
      const previous = sheetsForFinish(libraryRows, product, kind, finish).filter((sheet) => sheet.id !== saved.id);
      for (const sheet of previous) await removeLibrarySheet(sheet.id);
      setLibraryRows((rows) => [
        saved,
        ...rows.filter((row) => row.id !== saved.id && !previous.some((sheet) => sheet.id === row.id)),
      ]);
      const sheenNote = finish.trim()
        ? ` (${finish.trim()})`
        : kind === "sds" && productSheenSlots(product).some(Boolean)
          ? " (all sheens)"
          : "";
      setMessage(
        `Saved ${kind === "sds" ? "SDS" : "product data"} for ${paintProductSelectLabel(product)}${sheenNote}.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save that sheet.");
    } finally {
      setSheetBusy(null);
    }
  }

  async function deleteProductSheet(id: string) {
    setSheetBusy(id);
    setMessage(null);
    setError(null);
    try {
      await removeLibrarySheet(id);
      setLibraryRows((rows) => rows.filter((row) => row.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove that sheet.");
    } finally {
      setSheetBusy(null);
    }
  }

  async function onRefresh() {
    if (!user?.id) return;
    setRefreshing(true);
    setMessage(null);
    setError(null);
    try {
      await loadCatalog(user.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not refresh paint catalog");
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) return <p className="muted">Loading paint product &amp; sheen lists…</p>;
  if (!user?.id) return null;

  const fromFieldTools = source === "field-tools";
  const hiddenCount = hiddenProducts.length;
  const query = productQuery.trim().toLowerCase();
  const vendor = vendorFilter.trim().toLowerCase();
  const vendors = vendorOptions(products);
  const shownProducts = products.flatMap((product, index) => {
    if (vendor && product.manufacturer.trim().toLowerCase() !== vendor) return [];
    if (query && !product.product.toLowerCase().includes(query)) return [];
    if (missingOnly && !productMissingPdf(product, libraryRows)) return [];
    return [{ product, index }];
  });

  function showProductName(current: HTMLDivElement, name: string) {
    const title = current.querySelector(".paint-catalog-product-title");
    const rect = (title instanceof HTMLElement ? title : current).getBoundingClientRect();
    setNameTip({ name, left: Math.max(8, rect.left), top: Math.max(8, rect.top - 36) });
  }

  return (
    <form className="stack paint-catalog-settings" onSubmit={(e) => void onSave(e)}>
      {readOnly && <SharedSettingsNotice />}
      {(error || message) && (
        <div className={`banner ${error ? "banner-error" : "banner-ok"}`}>{error ?? message}</div>
      )}

      {!fromFieldTools && (
        <div className="banner banner-info">
          Could not load the Field Tools catalog, so built-in defaults are shown until it is
          available.
        </div>
      )}

      <div className="contact-directory-folders-wrap">
        <div className="contact-directory-folders" role="tablist" aria-label="Paint catalog">
          {CATALOG_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`paint-catalog-tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls={`paint-catalog-panel-${item.id}`}
              className={`contact-directory-folder${tab === item.id ? " contact-directory-folder--active" : ""}`}
              onClick={() => {
                setTab(item.id);
                setError(null);
                setMessage(null);
              }}
            >
              {item.label}
              <span className="contact-directory-folder-count">
                {item.id === "products" ? products.length : sheens.length}
              </span>
            </button>
          ))}
        </div>

        <fieldset
          disabled={readOnly}
          className="contact-directory-folder-panel stack settings-shared-fieldset"
          role="tabpanel"
          id={`paint-catalog-panel-${tab}`}
          aria-labelledby={`paint-catalog-tab-${tab}`}
        >
          {tab === "products" && (
            <section className="stack">
              <div className="paint-catalog-products">
                <div className="paint-catalog-products-toolbar">
                  <input
                    type="search"
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.preventDefault();
                    }}
                    placeholder="Search products"
                    aria-label="Search products"
                  />
                  <select
                    className="paint-catalog-vendor-filter"
                    value={vendorFilter}
                    onChange={(e) => setVendorFilter(e.target.value)}
                    aria-label="Paint vendor"
                  >
                    <option value="">All vendors</option>
                    {vendors.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                  <label className="paint-catalog-missing-toggle">
                    <input
                      type="checkbox"
                      checked={missingOnly}
                      onChange={(e) => setMissingOnly(e.target.checked)}
                    />
                    Missing PDFs only
                  </label>
                  <span className="paint-catalog-products-count">
                    {shownProducts.length} of {products.length} products shown
                    {hiddenCount ? ` · ${hiddenCount} hidden` : ""}
                  </span>
                </div>
                {!products.length ? (
                  <p className="muted small">No Field Tools paint products yet.</p>
                ) : (
                  <div className="paint-catalog-products-grid">
                    <div className="paint-catalog-products-head" role="row">
                      <span>Product</span>
                      <span title="VOC in grams per liter">VOC</span>
                      <span>Product data</span>
                      <span>SDS</span>
                      <span className="paint-catalog-hide-cell">Hide</span>
                    </div>
                    {shownProducts.map(({ product: p, index }) => {
                      const rowKey = productRowKey(p, index);
                      const open = openProductKeys.includes(rowKey);
                      const hidden = paintProductIsHidden(p.product, hiddenProducts);
                      const coverage = sheetCoverage(p, libraryRows);
                      return (
                        <div
                          key={rowKey}
                          className={`paint-catalog-product-block${hidden ? " is-hidden" : ""}`}
                        >
                          <div
                            className="paint-catalog-product-row"
                            role="button"
                            tabIndex={0}
                            aria-expanded={open}
                            onMouseEnter={(event) => showProductName(event.currentTarget, p.product)}
                            onMouseLeave={(event) => {
                              if (event.currentTarget === document.activeElement) return;
                              setNameTip(null);
                            }}
                            onFocus={(event) => showProductName(event.currentTarget, p.product)}
                            onBlur={() => setNameTip(null)}
                            onClick={() =>
                              setOpenProductKeys((keys) =>
                                keys.includes(rowKey) ? keys.filter((key) => key !== rowKey) : [...keys, rowKey],
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key !== "Enter" && e.key !== " ") return;
                              e.preventDefault();
                              setOpenProductKeys((keys) =>
                                keys.includes(rowKey) ? keys.filter((key) => key !== rowKey) : [...keys, rowKey],
                              );
                            }}
                          >
                            <span className="paint-catalog-product-main">
                              <span className={`paint-catalog-chevron${open ? " is-open" : ""}`} aria-hidden="true" />
                              <span className="paint-catalog-product-title">{p.product}</span>
                              {paintProductSheetManufacturer(p) ? (
                                <span className="paint-catalog-mfr">{paintProductSheetManufacturer(p)}</span>
                              ) : null}
                            </span>
                            {productSheenSlots(p).some(Boolean) ? (
                              <span className="paint-catalog-voc-note">Per sheen</span>
                            ) : (
                              <CatalogVocInput
                                product={p}
                                sheen=""
                                onDraft={(voc) =>
                                  setProducts((list) =>
                                    list.map((product) =>
                                      product.id && product.id === p.id ? { ...product, voc } : product,
                                    ),
                                  )
                                }
                                onCommit={(voc) => {
                                  if (!p.id) return;
                                  void savePaintProductVoc(p.id, voc).then((err) => {
                                    if (err) setError(err);
                                  });
                                }}
                              />
                            )}
                            <span className={`paint-catalog-coverage${coverage.dataHave < coverage.dataTotal ? " is-short" : ""}`}>
                              Data {coverage.dataHave}/{coverage.dataTotal}
                            </span>
                            <span className={`paint-catalog-coverage${coverage.sdsHave < coverage.sdsTotal ? " is-short" : ""}`}>
                              SDS {coverage.sdsHave}/{coverage.sdsTotal}
                            </span>
                            <span className="paint-catalog-hide-cell">
                              <label
                                className="paint-catalog-hide-toggle"
                                onClick={(e) => e.stopPropagation()}
                                onKeyDown={(e) => e.stopPropagation()}
                              >
                                <input
                                  type="checkbox"
                                  checked={hidden}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) =>
                                    setHiddenProducts((list) => toggleHiddenName(list, p.product, e.target.checked))
                                  }
                                  aria-label={`Hide ${p.product} from paint submittals`}
                                />
                              </label>
                            </span>
                          </div>
                          {open ? (
                            <div
                              className="paint-catalog-own-mfr"
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                            >
                              <label className="paint-catalog-own-mfr-toggle">
                                <input
                                  type="checkbox"
                                  checked={Boolean(p.product_manufacturer?.trim())}
                                  disabled={!p.id || readOnly}
                                  onChange={(e) => {
                                    if (!p.id) return;
                                    const next = e.target.checked ? defaultOwnManufacturer(p.product) : "";
                                    setProducts((list) =>
                                      list.map((product) =>
                                        product.id === p.id
                                          ? { ...product, product_manufacturer: next || undefined }
                                          : product,
                                      ),
                                    );
                                    void savePaintProductManufacturer(p.id, next).then(async (err) => {
                                      if (err) {
                                        setError(err);
                                        return;
                                      }
                                      setLibraryRows(await listProductSheetLibrary());
                                      setMessage(
                                        next
                                          ? `${p.product} uses ${next} as its manufacturer.`
                                          : `${p.product} uses the paint vendor as its manufacturer.`,
                                      );
                                    });
                                  }}
                                />
                                Own manufacturer
                              </label>
                              {p.product_manufacturer?.trim() ? (
                                <label className="paint-catalog-own-mfr-name">
                                  Manufacturer name
                                  <input
                                    value={p.product_manufacturer}
                                    aria-label={`Manufacturer name for ${p.product}`}
                                    placeholder="Zinsser"
                                    disabled={!p.id || readOnly}
                                    onChange={(e) => {
                                      const next = e.target.value;
                                      setProducts((list) =>
                                        list.map((product) =>
                                          product.id === p.id ? { ...product, product_manufacturer: next } : product,
                                        ),
                                      );
                                    }}
                                    onBlur={(e) => {
                                      if (!p.id) return;
                                      const next = e.target.value.trim() || defaultOwnManufacturer(p.product);
                                      void savePaintProductManufacturer(p.id, next).then(async (err) => {
                                        if (err) {
                                          setError(err);
                                          return;
                                        }
                                        setProducts((list) =>
                                          list.map((product) =>
                                            product.id === p.id ? { ...product, product_manufacturer: next } : product,
                                          ),
                                        );
                                        setLibraryRows(await listProductSheetLibrary());
                                      });
                                    }}
                                  />
                                </label>
                              ) : null}
                            </div>
                          ) : null}
                          {open && !p.is_primer ? (
                            <div
                              className="paint-catalog-topcoat"
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                            >
                              <span>Primer</span>
                              <ProductPicker
                                options={catalogPickerOptions(
                                  products,
                                  (product) => Boolean(product.is_primer) && product.id !== p.id,
                                  p.paired_primer_id ?? "",
                                )}
                                value={p.paired_primer_id ?? ""}
                                ownVendor={catalogPickerVendor(p)}
                                label={`Primer for ${p.product}`}
                                disabled={!p.id || readOnly}
                                onChange={(primerId) => {
                                  if (!p.id) return;
                                  setProducts((list) =>
                                    list.map((product) =>
                                      product.id === p.id
                                        ? { ...product, paired_primer_id: primerId || null }
                                        : product,
                                    ),
                                  );
                                  void savePaintProductPrimer(p.id, primerId).then((err) => {
                                    if (err) setError(err);
                                  });
                                }}
                              />
                            </div>
                          ) : null}
                          {open && !p.is_primer ? (
                            <div
                              className="paint-catalog-topcoat"
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                            >
                              <span>Top coat</span>
                              <ProductPicker
                                options={catalogPickerOptions(
                                  products,
                                  (product) => product.id !== p.id,
                                  p.paired_topcoat_id ?? "",
                                )}
                                value={p.paired_topcoat_id ?? ""}
                                ownVendor={catalogPickerVendor(p)}
                                label={`Top coat for ${p.product}`}
                                disabled={!p.id || readOnly}
                                onChange={(topcoatId) => {
                                  if (!p.id) return;
                                  setProducts((list) =>
                                    list.map((product) =>
                                      product.id === p.id
                                        ? { ...product, paired_topcoat_id: topcoatId || null }
                                        : product,
                                    ),
                                  );
                                  void savePaintProductTopcoat(p.id, topcoatId).then((err) => {
                                    if (err) setError(err);
                                  });
                                }}
                              />
                            </div>
                          ) : null}
                          {open
                            ? catalogSheetRows(p).map((slot) => (
                                <div
                                  key={`${rowKey}-${slot.sheen || "all"}`}
                                  className="paint-catalog-sheen-row"
                                >
                                  <span className="paint-catalog-sheen-label">{sheenSlotLabel(slot.sheen)}</span>
                                  {slot.sheen ? (
                                    <CatalogVocInput
                                      product={p}
                                      sheen={slot.sheen}
                                      onDraft={(voc) =>
                                        setProducts((list) =>
                                          list.map((product) =>
                                            product.id && product.id === p.id
                                              ? {
                                                  ...product,
                                                  vocBySheen: { ...product.vocBySheen, [slot.sheen]: voc },
                                                }
                                              : product,
                                          ),
                                        )
                                      }
                                      onCommit={(voc) => {
                                        if (!p.id) return;
                                        void savePaintProductSheenVoc(p.id, slot.sheen, voc).then((err) => {
                                          if (err) setError(err);
                                        });
                                      }}
                                    />
                                  ) : (
                                    <span />
                                  )}
                                  {slot.productData ? (
                                    <ProductSheetCell
                                      product={p}
                                      kind="product_data"
                                      finish={slot.sheen}
                                      sheets={libraryRows}
                                      busy={sheetBusy === sheetBusyKey(p, "product_data", slot.sheen)}
                                      disabled={readOnly || Boolean(sheetBusy)}
                                      onPick={(file) => void addProductSheet(p, "product_data", slot.sheen, file)}
                                      onRemove={(id) => void deleteProductSheet(id)}
                                    />
                                  ) : (
                                    <span className="muted small">—</span>
                                  )}
                                  <ProductSheetCell
                                    product={p}
                                    kind="sds"
                                    finish={slot.sheen}
                                    sheets={libraryRows}
                                    busy={sheetBusy === sheetBusyKey(p, "sds", slot.sheen)}
                                    disabled={readOnly || Boolean(sheetBusy)}
                                    onPick={(file) => void addProductSheet(p, "sds", slot.sheen, file)}
                                    onRemove={(id) => void deleteProductSheet(id)}
                                  />
                                  <span className="paint-catalog-hide-cell" />
                                </div>
                              ))
                            : null}
                        </div>
                      );
                    })}
                    {!shownProducts.length ? <p className="muted small">No products match.</p> : null}
                  </div>
                )}
              </div>
            </section>
          )}

          {tab === "sheens" && (
            <section className="stack">
              <p className="muted small">
                Sheen options from Field Tools. Combined values like &quot;Flat and Eggshell&quot; are
                allowed on submittals.
              </p>
              <div className="paint-settings-table-wrap">
                <table className="paint-settings-table">
                  <thead>
                    <tr>
                      <th>Sheen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!sheens.length ? (
                      <tr>
                        <td className="muted small">No Field Tools sheens yet.</td>
                      </tr>
                    ) : (
                      sheens.map((sheen, i) => (
                        <tr key={`sheen-${i}`}>
                          <td>{sheen}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </fieldset>
      </div>

      <div className="row-gap">
        {!readOnly && (
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save hidden products"}
          </button>
        )}
        {tab === "products" && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!products.length}
            onClick={() => downloadPaintProductsCsv(products, hiddenProducts, libraryRows)}
          >
            Export CSV
          </button>
        )}
        <button type="button" className="btn btn-secondary" disabled={refreshing} onClick={() => void onRefresh()}>
          {refreshing ? "Refreshing…" : "Refresh from Field Tools"}
        </button>
      </div>
      {createPortal(
        <span
          ref={nameTipRef}
          className="paint-catalog-name-tip"
          role="tooltip"
          popover="manual"
          style={{
            position: "fixed",
            zIndex: 10000,
            inset: "auto",
            margin: 0,
            left: nameTip?.left ?? -9999,
            top: nameTip?.top ?? -9999,
            maxWidth: "28rem",
            padding: "6px 10px",
            border: "1px solid var(--status-info)",
            borderRadius: "var(--radius)",
            background: "var(--tooltip-bg)",
            color: "var(--on-accent)",
            fontSize: 13,
            lineHeight: 1.35,
            boxShadow: "0 8px 24px var(--shadow-strong)",
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {nameTip?.name ?? ""}
        </span>,
        document.body,
      )}
    </form>
  );
}
