import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { SubmittalsHubTabs } from "../components/submittals/SubmittalsHubTabs";
import { ImportApprovedBrushoutsModal } from "../components/paint/ImportApprovedBrushoutsModal";
import { PaintEstimatesCard } from "../components/paint/PaintEstimatesCard";
import { useAuth } from "../contexts/AuthContext";
import { buildBrushoutImportSources, listProjectBrushouts, mergePaintItemsIntoBrushoutRows, saveProjectBrushouts, stampBrushoutPrimerFields, brushoutPrimerCaption, isStandalonePrimerBrushout, } from "../lib/approvedBrushouts";
import { applyApprovedPaintVendor } from "../lib/fieldTrackerProject";
import { loadPaintProducts } from "../lib/paintCatalog";
import { PAINT_VENDOR_OPTIONS } from "../lib/googleSheetsConfig";
import { normalizePaintVendor } from "../lib/paintTrackerSync";
import { useProjectTradeData } from "../lib/useProjectTradeData";
import { normalizePaintSubmittal } from "../types/tradeDocuments";
function emptyRow(sortOrder) {
    return {
        paint_vendor: "",
        label: "",
        floor: "",
        manufacturer: "",
        color: "",
        product: "",
        sheen: "",
        display_line: "",
        approved: false,
        sort_order: sortOrder,
        catalog_item_id: null,
        primer_catalog_id: null,
        primer_name: null,
        self_priming: null,
    };
}
function lineSignature(rows) {
    return JSON.stringify(rows.map((row) => ({
        id: row.id ?? "",
        label: row.label,
        floor: row.floor,
        manufacturer: row.manufacturer,
        color: row.color,
        product: row.product,
        sheen: row.sheen,
        display_line: row.display_line,
        approved: row.approved,
        sort_order: row.sort_order,
    })));
}
function latestSavedAt(rows) {
    const times = rows
        .map((row) => row.updated_at)
        .filter((value) => Boolean(value));
    if (!times.length)
        return null;
    return times.sort().at(-1) ?? null;
}
function formatSavedTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime()))
        return "";
    return date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}
export function ApprovedBrushoutsPage() {
    const { project, projectId } = useOutletContext();
    const { user } = useAuth();
    const { tradeData } = useProjectTradeData(projectId);
    const [rows, setRows] = useState([]);
    const [paintVendor, setPaintVendor] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [status, setStatus] = useState(null);
    const [importOpen, setImportOpen] = useState(false);
    const [savedApprovedCount, setSavedApprovedCount] = useState(0);
    const [savedSignature, setSavedSignature] = useState(() => lineSignature([]));
    const [lastSavedAt, setLastSavedAt] = useState(null);
    const [products, setProducts] = useState([]);
    const approveHeaderRef = useRef(null);
    const approverName = user?.email?.split("@")[0] ?? "PM";
    const paintSubmittal = useMemo(() => normalizePaintSubmittal(tradeData.paint_submittal), [tradeData.paint_submittal]);
    const importSources = useMemo(() => buildBrushoutImportSources(paintSubmittal, tradeData.paint_submittal_history), [paintSubmittal, tradeData.paint_submittal_history]);
    const canImport = importSources.some((source) => source.items.length > 0);
    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const data = await listProjectBrushouts(projectId);
            const nextRows = data.map((r) => ({
                id: r.id,
                paint_vendor: r.paint_vendor,
                label: r.label,
                floor: r.floor,
                manufacturer: r.manufacturer,
                color: r.color,
                product: r.product,
                sheen: r.sheen,
                display_line: r.display_line,
                approved: r.approved,
                sort_order: r.sort_order,
                catalog_item_id: r.catalog_item_id ?? null,
                primer_catalog_id: r.primer_catalog_id ?? null,
                primer_name: r.primer_name ?? null,
                self_priming: r.self_priming ?? null,
            }));
            setRows(nextRows);
            setSavedSignature(lineSignature(nextRows));
            setLastSavedAt(latestSavedAt(data));
            setPaintVendor(normalizePaintVendor(data[0]?.paint_vendor ?? paintSubmittal.paint_vendor ?? ""));
            setSavedApprovedCount(data.filter((r) => r.approved && !isStandalonePrimerBrushout(r)).length);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Load failed");
        }
        finally {
            setLoading(false);
        }
    }, [projectId, paintSubmittal.paint_vendor]);
    useEffect(() => {
        void load();
    }, [load]);
    useEffect(() => {
        const uid = user?.id;
        if (!uid)
            return;
        let cancelled = false;
        void loadPaintProducts(uid, { includeHidden: true })
            .then((rows) => {
            if (!cancelled)
                setProducts(rows);
        })
            .catch(() => {
            if (!cancelled)
                setProducts([]);
        });
        return () => {
            cancelled = true;
        };
    }, [user?.id]);
    const finishRows = useMemo(() => rows.filter((row) => !isStandalonePrimerBrushout(row)), [rows]);
    const approvedCount = useMemo(() => finishRows.filter((r) => r.approved).length, [finishRows]);
    async function onVendorChange(value) {
        const vendor = normalizePaintVendor(value);
        setPaintVendor(vendor);
        setRows((prev) => prev.map((row) => ({ ...row, paint_vendor: vendor })));
        setError(null);
        const err = await applyApprovedPaintVendor(projectId, vendor);
        if (err) {
            setError(err);
            return;
        }
        setStatus(`Paint vendor set to ${vendor}. Material Tracker and the paint submittal now use it.`);
    }
    function onImportSelected(selectedItems) {
        const vendor = normalizePaintVendor(paintVendor.trim() || paintSubmittal.paint_vendor?.trim() || "");
        if (!selectedItems.length) {
            setError("Select at least one color to import.");
            return;
        }
        setPaintVendor(vendor);
        const merged = mergePaintItemsIntoBrushoutRows(rows, selectedItems, vendor, products);
        setRows(merged.rows);
        setImportOpen(false);
        const addedLabel = merged.added === 1 ? "Added 1 line" : `Added ${merged.added} lines`;
        const updatedLabel = merged.updated > 0
            ? ` Updated primer on ${merged.updated} existing line${merged.updated === 1 ? "" : "s"}.`
            : "";
        const follow = merged.added > 0 ? " Check Approved on the ones ready for field use, then save." : "";
        setStatus(`${addedLabel}.${updatedLabel}${follow}`);
        setError(null);
    }
    function updateRow(index, patch) {
        setRows((prev) => prev.map((row, i) => {
            if (i !== index)
                return row;
            const next = { ...row, ...patch };
            if (patch.label !== undefined || patch.floor !== undefined || patch.color !== undefined) {
                const parts = [next.label, next.floor.replace(/Floor/gi, "FL"), next.color].filter(Boolean);
                next.display_line = parts.join(" - ");
            }
            return next;
        }));
    }
    function removeRow(index) {
        setRows((prev) => prev.filter((_, i) => i !== index));
    }
    function approveAll(on) {
        setRows((prev) => prev.map((r) => ({ ...r, approved: on })));
    }
    async function onSave() {
        const approvedRows = rows.filter((r) => r.approved);
        if (!approvedRows.length) {
            setError("Check Approved on at least one line before saving.");
            return;
        }
        setBusy(true);
        setError(null);
        setStatus(null);
        try {
            const stamped = stampBrushoutPrimerFields(rows.map((r) => ({
                ...r,
                paint_vendor: paintVendor.trim() || r.paint_vendor,
            })), paintSubmittal.items, products);
            setRows(stamped);
            await saveProjectBrushouts(projectId, project.job_number, stamped, approverName);
            const vendorErr = await applyApprovedPaintVendor(projectId, paintVendor.trim() || "PPG");
            if (vendorErr)
                throw new Error(vendorErr);
            setStatus(`Saved. ${stamped.filter((row) => row.approved && !isStandalonePrimerBrushout(row)).length} approved line(s) available to Field Tools.`);
            await load();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Save failed");
        }
        finally {
            setBusy(false);
        }
    }
    const dirty = lineSignature(rows) !== savedSignature;
    const allApproved = finishRows.length > 0 && approvedCount === finishRows.length;
    const someApproved = approvedCount > 0 && !allApproved;
    const savedTime = lastSavedAt ? formatSavedTime(lastSavedAt) : "";
    useEffect(() => {
        if (approveHeaderRef.current)
            approveHeaderRef.current.indeterminate = someApproved;
    }, [someApproved, rows.length]);
    return (_jsxs("div", { className: "submittals-hub stack", children: [_jsx(SubmittalsHubTabs, { badgeCount: loading ? undefined : savedApprovedCount }), _jsxs("div", { className: "brushout-page-heading", children: [_jsxs("div", { className: "brushout-page-title-row", children: [_jsx("h2", { className: "page-title", children: "Approved brush-outs" }), !loading ? (_jsxs("p", { className: `brushout-save-pill${dirty ? " is-dirty" : " is-saved"}`, children: [_jsx("span", { className: "brushout-save-pill-mark", "aria-hidden": "true", children: dirty ? (_jsx("span", { className: "brushout-save-pill-dot" })) : (_jsx("svg", { viewBox: "0 0 16 16", width: "13", height: "13", children: _jsx("path", { d: "M3.5 8.4 6.4 11.3 12.5 4.7", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round", strokeLinejoin: "round" }) })) }), dirty
                                        ? `Unsaved changes · ${approvedCount} of ${finishRows.length} approved · Field Tools shows ${savedApprovedCount}`
                                        : `Saved · ${approvedCount} of ${finishRows.length} approved · Field Tools shows ${savedApprovedCount}${savedTime ? ` · ${savedTime}` : ""}`] })) : null] }), _jsxs("p", { className: "muted small", children: ["Job ", project.job_number, project.job_name ? ` — ${project.job_name}` : "", " \u00B7 Checked lines go to Field Tools."] })] }), error && _jsx("div", { className: "banner banner-error", children: error }), status && !error && _jsx("div", { className: "banner banner-ok", children: status }), _jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsxs("label", { className: "stack gap-xs", style: { minWidth: 220 }, children: [_jsx("span", { className: "label", children: "Paint vendor \u00B7 job-wide, also sets Material Tracker" }), _jsx("select", { className: "input", value: normalizePaintVendor(paintVendor), disabled: busy || loading, onChange: (e) => void onVendorChange(e.target.value), children: PAINT_VENDOR_OPTIONS.map((vendor) => (_jsx("option", { value: vendor, children: vendor }, vendor))) })] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn ghost", onClick: () => setImportOpen(true), disabled: busy || loading || !canImport, children: "Import from paint submittal" }), _jsx("button", { type: "button", className: "btn ghost", onClick: () => setRows((prev) => [...prev, emptyRow(prev.length)]), disabled: busy, children: "+ Add line" }), _jsx("button", { type: "button", className: `btn${dirty ? " btn-primary" : " btn-secondary"}`, onClick: () => void onSave(), disabled: busy || loading, children: busy ? "Saving…" : "Save approved" })] })] }), loading ? (_jsx("p", { className: "muted", children: "Loading\u2026" })) : rows.length === 0 ? (_jsx("p", { className: "muted small", children: "No brush-out lines yet. Use Import to pick one or more colors from the paint submittal, or add a line manually." })) : (_jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table brushout-lines-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "brushout-col-approved", children: _jsx("input", { ref: approveHeaderRef, type: "checkbox", checked: allApproved, disabled: !rows.length || busy, "aria-label": "Approve all lines", onChange: () => approveAll(!allApproved) }) }), _jsx("th", { className: "brushout-col-label", children: "Label" }), _jsx("th", { className: "brushout-col-location", children: "Location" }), _jsx("th", { className: "brushout-col-color", children: "Color" }), _jsx("th", { className: "brushout-col-product", children: "Product" }), _jsx("th", { className: "brushout-col-sheen", children: "Sheen" }), _jsx("th", { className: "brushout-col-field", children: "Field display" }), _jsx("th", { className: "brushout-col-remove" })] }) }), _jsx("tbody", { children: rows.map((row, index) => {
                                        const primerCaption = brushoutPrimerCaption(row, products);
                                        return (_jsxs(Fragment, { children: [_jsxs("tr", { children: [_jsx("td", { className: "brushout-col-approved", children: _jsx("input", { type: "checkbox", checked: row.approved, onChange: (e) => updateRow(index, { approved: e.target.checked }), "aria-label": `Approved ${row.label || index + 1}` }) }), _jsx("td", { className: "brushout-col-label", children: _jsx("input", { className: "input", value: row.label, title: row.label || undefined, onChange: (e) => updateRow(index, { label: e.target.value }) }) }), _jsx("td", { className: "brushout-col-location", children: _jsx("input", { className: "input", value: row.floor, placeholder: "e.g. Ext walls, trim", onChange: (e) => updateRow(index, { floor: e.target.value }) }) }), _jsx("td", { className: "brushout-col-color", children: _jsx("input", { className: "input", value: row.color, title: row.color || undefined, onChange: (e) => updateRow(index, { color: e.target.value }) }) }), _jsx("td", { className: "brushout-col-product", children: _jsx("input", { className: "input", value: row.product, onChange: (e) => updateRow(index, { product: e.target.value }) }) }), _jsx("td", { className: "brushout-col-sheen", children: _jsx("input", { className: "input", value: row.sheen, title: row.sheen || undefined, onChange: (e) => updateRow(index, { sheen: e.target.value }) }) }), _jsx("td", { className: "brushout-col-field", children: _jsx("span", { className: "brushout-field-chip", title: row.display_line || undefined, children: row.display_line || "—" }) }), _jsx("td", { className: "brushout-col-remove", children: _jsx("button", { type: "button", className: "btn ghost btn-sm", onClick: () => removeRow(index), children: "\u00D7" }) })] }), primerCaption ? (_jsx("tr", { children: _jsx("td", { className: "brushout-primer-line", children: primerCaption }) })) : null] }, row.id ?? `new-${index}`));
                                    }) })] }) }))] }), !loading ? (_jsx(PaintEstimatesCard, { projectId: projectId, jobNumber: project.job_number, brushoutRows: rows, updatedByName: approverName, importSources: importSources, paintVendor: paintVendor })) : null, importOpen && (_jsx(ImportApprovedBrushoutsModal, { sources: importSources, existingRows: rows, onClose: () => setImportOpen(false), onConfirm: onImportSelected }))] }));
}
