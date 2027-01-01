import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LinkBrushoutPrepModal } from "../components/brushout/LinkBrushoutPrepModal";
import { OpenBrushoutPrepModal } from "../components/brushout/OpenBrushoutPrepModal";
import { EmailVendorModal } from "../components/paint/EmailVendorModal";
import { PaintBulkAddModal } from "../components/paint/PaintBulkAddModal";
import { PaintItemRow } from "../components/paint/PaintItemRow";
import { PaintImageImport } from "../components/PaintImageImport";
import { useAuth } from "../contexts/AuthContext";
import { useLetterhead } from "../contexts/LetterheadContext";
import { buildPrepRecord, linkBrushoutPrepToProject, listBrushoutPrepsSorted, loadBrushoutPreps, markPrepLinked, paintItemHasContent, prepPaintItems, saveBrushoutPreps, upsertPrepInList, } from "../lib/brushoutPrepStorage";
import { dropPaintPlaceholders, paintColorColumnCh } from "../lib/paintItemLabels";
import { loadPaintColors, loadPaintProducts, loadPaintSheens, omitCatalogPrimerItems, } from "../lib/paintCatalog";
import { paintItemsFromExtractedRows } from "../lib/paintImageImport";
import { vendorDisplayName } from "../lib/paintVendorEmail";
import { loadPaintUserSettings } from "../lib/paintUserSettings";
import { emptyPaintItem } from "../types/tradeDocuments";
function moveItem(items, from, to) {
    if (to < 0 || to >= items.length)
        return items;
    const next = [...items];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    return next;
}
function emptyDraft() {
    return {
        prep_id: null,
        internal_reference: "",
        site_location: "",
        gc: "",
        paint_vendor: "",
        items: [emptyPaintItem()],
    };
}
function statusLine(draft) {
    if (!draft.prep_id)
        return "Unsaved prep — enter reference fields and click Save prep.";
    const parts = [`Prep ${draft.prep_id}`];
    if (draft.internal_reference.trim())
        parts.push(draft.internal_reference.trim());
    const lines = draft.items.filter(paintItemHasContent).length;
    parts.push(`(${lines} lines, ${draft.status ?? "open"})`);
    if (draft.linked_job_key)
        parts.push(`→ linked to project`);
    return parts.join(" · ");
}
export function BrushOutRequestPage() {
    const { user } = useAuth();
    const { branding } = useLetterhead();
    const [draft, setDraft] = useState(emptyDraft);
    const [preps, setPreps] = useState([]);
    const [userSettings, setUserSettings] = useState(null);
    const [products, setProducts] = useState([]);
    const [catalogProducts, setCatalogProducts] = useState([]);
    const [sheens, setSheens] = useState([]);
    const [colors, setColors] = useState(null);
    const [catalogLoading, setCatalogLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [bulkOpen, setBulkOpen] = useState(false);
    const [openModal, setOpenModal] = useState(false);
    const [linkModal, setLinkModal] = useState(false);
    const [emailOpen, setEmailOpen] = useState(false);
    const [error, setError] = useState(null);
    const [status, setStatus] = useState(null);
    const [dragFrom, setDragFrom] = useState(null);
    const [dragOver, setDragOver] = useState(null);
    useEffect(() => {
        if (!user?.id)
            return;
        void loadBrushoutPreps(user.id).then(setPreps);
        void loadPaintUserSettings(user.id).then((settings) => {
            setUserSettings(settings);
            setDraft((d) => ({
                ...d,
                paint_vendor: d.paint_vendor || (settings.vendors[0] ? vendorDisplayName(settings.vendors[0]) : ""),
            }));
        });
    }, [user?.id]);
    useEffect(() => {
        let cancelled = false;
        void (async () => {
            try {
                const uid = user?.id ?? null;
                const [visible, all, s, c] = await Promise.all([
                    loadPaintProducts(uid),
                    loadPaintProducts(uid, { includeHidden: true }),
                    loadPaintSheens(uid),
                    loadPaintColors(),
                ]);
                if (!cancelled) {
                    setProducts(visible);
                    setCatalogProducts(all);
                    setSheens(s);
                    setColors(c);
                }
            }
            catch (e) {
                if (!cancelled)
                    setError(e instanceof Error ? e.message : "Could not load paint catalogs");
            }
            finally {
                if (!cancelled)
                    setCatalogLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [user?.id]);
    const sortedPreps = useMemo(() => listBrushoutPrepsSorted(preps), [preps]);
    const currentRecord = draft.prep_id ? preps.find((p) => p.prep_id === draft.prep_id) ?? null : null;
    function patchItem(index, patch) {
        setDraft((d) => ({
            ...d,
            items: d.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
        }));
    }
    function onImported(rows) {
        const mapped = paintItemsFromExtractedRows(rows, products);
        setDraft((d) => {
            const existing = dropPaintPlaceholders(d.items);
            const merged = [...existing, ...mapped];
            return { ...d, items: merged.length ? merged : [emptyPaintItem()] };
        });
        setError(null);
    }
    function newPrep() {
        const defaultVendor = userSettings?.vendors[0] ? vendorDisplayName(userSettings.vendors[0]) : "";
        setDraft({ ...emptyDraft(), paint_vendor: defaultVendor });
        setStatus(null);
        setError(null);
    }
    function loadPrep(prepId) {
        const prep = preps.find((p) => p.prep_id === prepId);
        if (!prep) {
            setError(`Prep ${prepId} not found.`);
            return;
        }
        const items = prepPaintItems(prep);
        setDraft({
            prep_id: prep.prep_id,
            internal_reference: prep.internal_reference ?? "",
            site_location: prep.site_location ?? "",
            gc: prep.gc ?? "",
            paint_vendor: prep.paint_vendor ?? (userSettings?.vendors[0] ? vendorDisplayName(userSettings.vendors[0]) : ""),
            items: items.length ? items : [emptyPaintItem()],
            status: prep.status,
            emailed_date: prep.emailed_date,
            linked_job_key: prep.linked_job_key,
            linked_at: prep.linked_at,
            created: prep.created,
        });
        setOpenModal(false);
        setStatus(`Opened ${prep.prep_id}.`);
        setError(null);
    }
    async function ensureSavedPrep() {
        if (!user?.id)
            return null;
        setSaving(true);
        setError(null);
        const { record, error: buildErr } = buildPrepRecord(draft, currentRecord, preps);
        if (buildErr) {
            setSaving(false);
            setError(buildErr);
            return null;
        }
        const nextPreps = upsertPrepInList(preps, record);
        const saveErr = await saveBrushoutPreps(user.id, nextPreps);
        setSaving(false);
        if (saveErr) {
            setError(saveErr);
            return null;
        }
        setPreps(nextPreps);
        setDraft((d) => ({
            ...d,
            prep_id: record.prep_id,
            status: record.status,
            emailed_date: record.emailed_date,
            linked_job_key: record.linked_job_key,
            linked_at: record.linked_at,
            created: record.created,
        }));
        return { prepId: record.prep_id, nextPreps };
    }
    async function savePrep() {
        const saved = await ensureSavedPrep();
        if (saved)
            setStatus(`Brush-out prep saved as ${saved.prepId}.`);
    }
    async function onLink(projectId, mergeMode) {
        if (!user?.id)
            return;
        const saved = await ensureSavedPrep();
        if (!saved)
            return;
        const prep = saved.nextPreps.find((p) => p.prep_id === saved.prepId) ?? buildPrepRecord(draft, currentRecord, preps).record;
        setSaving(true);
        const linkErr = await linkBrushoutPrepToProject(projectId, prep, mergeMode);
        if (linkErr) {
            setSaving(false);
            setError(linkErr);
            return;
        }
        const nextPreps = markPrepLinked(saved.nextPreps, saved.prepId, projectId);
        const saveErr = await saveBrushoutPreps(user.id, nextPreps);
        setSaving(false);
        if (saveErr) {
            setError(saveErr);
            return;
        }
        setPreps(nextPreps);
        setDraft((d) => ({ ...d, prep_id: saved.prepId, status: "linked", linked_job_key: projectId }));
        setLinkModal(false);
        setStatus(`Paint lines linked to project. Open the job's Paint submittals tab to generate submittals or use PDF / Google Sheets.`);
    }
    function openEmail() {
        if (!draft.site_location.trim()) {
            setError("Enter a site/location for the vendor email.");
            return;
        }
        const lines = draft.items.filter((i) => i.product.trim() || i.color.trim());
        if (!lines.length) {
            setError("Add at least one paint line with a color before emailing.");
            return;
        }
        setError(null);
        setEmailOpen(true);
    }
    async function openLinkDialog() {
        if (!draft.prep_id) {
            const ok = window.confirm("Save this prep before linking to a job?");
            if (!ok)
                return;
            const saved = await ensureSavedPrep();
            if (!saved)
                return;
        }
        setLinkModal(true);
    }
    const emailItems = omitCatalogPrimerItems(draft.items.filter((i) => i.product.trim() || i.color.trim()), catalogProducts);
    const vendorOptions = userSettings?.vendors ?? [];
    return (_jsxs("div", { className: "page stack", children: [_jsx("div", { className: "page-header", children: _jsxs("div", { children: [_jsx("h1", { children: "Brush-out request" }), _jsx("p", { className: "muted", children: "Start brush-outs before the office assigns an official job number and name. Use site/location in the vendor email \u2014 not a job name. When the job is created, reply to that email with the job # and name, then link the prep into the project's Paint submittals." })] }) }), error && _jsx("div", { className: "banner banner-error", children: error }), status && _jsx("div", { className: "banner banner-ok", children: status }), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Reference (for this request)" }), _jsxs("div", { className: "grid-2", children: [_jsxs("label", { children: ["Internal reference", _jsx("input", { value: draft.internal_reference, onChange: (e) => setDraft((d) => ({ ...d, internal_reference: e.target.value })), placeholder: "Ironwood Commercial Builders" })] }), _jsxs("label", { children: ["GC (optional)", _jsx("input", { value: draft.gc, onChange: (e) => setDraft((d) => ({ ...d, gc: e.target.value })) })] }), _jsxs("label", { children: ["Site / location", _jsx("input", { value: draft.site_location, onChange: (e) => setDraft((d) => ({ ...d, site_location: e.target.value })), placeholder: "Citi Bank 101 Arroyo Drive" })] }), _jsxs("label", { children: ["Paint vendor", _jsx("select", { value: draft.paint_vendor, onChange: (e) => setDraft((d) => ({ ...d, paint_vendor: e.target.value })), children: vendorOptions.map((v) => {
                                            const label = vendorDisplayName(v);
                                            return (_jsx("option", { value: label, children: label }, v.vendor_email));
                                        }) })] })] }), _jsx("p", { className: "muted small", children: "Internal reference is for JobFlow only \u2014 not included in the vendor email." }), _jsx("p", { className: "muted small brushout-prep-status", children: statusLine(draft) })] }), _jsxs("section", { className: "card row-gap wrap brushout-toolbar", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: newPrep, children: "New prep" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => setOpenModal(true), children: "Open prep\u2026" }), _jsx("button", { type: "button", className: "btn btn-primary", disabled: saving, onClick: () => void savePrep(), children: saving ? "Saving…" : "Save prep" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: saving, onClick: () => void openLinkDialog(), children: "Link to job\u2026" }), _jsx("button", { type: "button", className: "btn btn-warning", onClick: openEmail, children: "Order Brushouts" }), draft.linked_job_key && (_jsx(Link, { className: "btn btn-secondary", to: `/projects/${draft.linked_job_key}/submittals/paint`, children: "Open linked project" }))] }), _jsx(PaintImageImport, { onImported: onImported, layout: "row" }), _jsxs("section", { className: "card stack paint-items-section", children: [_jsxs("div", { className: "row-between paint-items-toolbar", children: [_jsxs("div", { children: [_jsx("h3", { children: "Paint lines" }), _jsxs("p", { className: "muted small paint-lookup-hint", children: ["Type a color number or name, then press ", _jsx("kbd", { children: "Enter" }), " or click ", _jsx("strong", { children: "Lookup" }), "."] })] }), _jsxs("div", { className: "paint-add-buttons", children: [_jsx("button", { type: "button", className: "btn btn-icon btn-primary", title: "Add row", onClick: () => setDraft((d) => ({ ...d, items: [...d.items, emptyPaintItem()] })), children: "+" }), _jsx("button", { type: "button", className: "btn btn-icon btn-primary", title: "Add multiple rows", disabled: catalogLoading, onClick: () => setBulkOpen(true), children: "++" })] })] }), catalogLoading && _jsx("p", { className: "muted small", children: "Loading color catalog\u2026" }), _jsxs("div", { className: "paint-items-grid", role: "table", "aria-label": "Brush-out paint lines", style: { "--paint-color-ch": paintColorColumnCh(draft.items.map((item) => item.color)) }, children: [_jsxs("div", { className: "paint-items-header", role: "row", children: [_jsx("span", { className: "paint-row-handle-spacer", "aria-hidden": true }), _jsx("span", { className: "paint-col-head paint-col-label", children: "Label" }), _jsx("span", { className: "paint-col-head paint-col-floor", children: "Location" }), _jsx("span", { className: "paint-col-head paint-col-color", children: "Color" }), _jsx("span", { className: "paint-col-head paint-col-product", children: "Product" }), _jsx("span", { className: "paint-col-head paint-col-sheen", children: "Sheen" }), _jsx("span", { className: "paint-col-head paint-col-head-actions", "aria-hidden": true })] }), draft.items.map((item, index) => (_jsx(PaintItemRow, { item: item, index: index, total: draft.items.length, products: products, catalogProducts: catalogProducts, sheenOptions: sheens, colors: colors, showPreviousColor: false, showFloor: true, autoLabel: false, dragging: dragFrom === index, dragOver: dragOver === index, onChange: (patch) => patchItem(index, patch), onDragStart: () => setDragFrom(index), onDragOver: (e) => {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = "move";
                                    setDragOver(index);
                                }, onDragLeave: () => setDragOver((cur) => (cur === index ? null : cur)), onDrop: () => {
                                    if (dragFrom !== null && dragFrom !== index) {
                                        setDraft((d) => ({ ...d, items: moveItem(d.items, dragFrom, index) }));
                                    }
                                    setDragFrom(null);
                                    setDragOver(null);
                                }, onDragEnd: () => {
                                    setDragFrom(null);
                                    setDragOver(null);
                                }, onRemove: () => setDraft((d) => ({
                                    ...d,
                                    items: d.items.length > 1 ? d.items.filter((_, i) => i !== index) : d.items,
                                })) }, index)))] })] }), bulkOpen && (_jsx(PaintBulkAddModal, { products: products, sheenOptions: sheens, autoLabel: false, nextAutoLabelIndex: dropPaintPlaceholders(draft.items).length, existingLabels: draft.items.map((item) => item.label), onAdd: (items) => setDraft((d) => ({
                    ...d,
                    items: [...dropPaintPlaceholders(d.items), ...items],
                })), onClose: () => setBulkOpen(false) })), openModal && (_jsx(OpenBrushoutPrepModal, { preps: sortedPreps, onOpen: loadPrep, onClose: () => setOpenModal(false) })), linkModal && draft.prep_id && (_jsx(LinkBrushoutPrepModal, { prep: preps.find((p) => p.prep_id === draft.prep_id) ??
                    buildPrepRecord(draft, currentRecord, preps).record, onLink: (projectId, mergeMode) => void onLink(projectId, mergeMode), onClose: () => setLinkModal(false) })), emailOpen && userSettings && (_jsx(EmailVendorModal, { jobNumber: "", jobName: "", items: emailItems, submittalType: "original", vendors: userSettings.vendors, defaultQty: userSettings.default_brushout_qty, signature: userSettings.signature, logoUrl: branding.logoUrl, mode: "prep", prepSite: draft.site_location, prepGc: draft.gc, composeEmailMethod: userSettings.compose_email_method, onClose: () => setEmailOpen(false) }))] }));
}
