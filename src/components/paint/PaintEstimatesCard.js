import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ImportApprovedBrushoutsModal } from "./ImportApprovedBrushoutsModal";
import { PaintProductSelect } from "./PaintFieldSelects";
import { useAuth } from "../../contexts/AuthContext";
import { getProductDisplay, loadPaintProducts, loadPaintSheens, sheensForPaintProduct, } from "../../lib/paintCatalog";
import { gallonsLabel, lastMinUncountedLabel, loadLastMinUncounted, estimateDraftsFromPaintItems, loadPaintEstimates, mergePaintEstimates, paintEstimateKey, parseAdjustmentGallons, parseEstimateGallons, savePaintEstimates, } from "../../lib/paintEstimates";
let customSeq = 0;
function isUnsavedRow(key) {
    return key.startsWith("custom-") || key.startsWith("typed-");
}
function emptyCustomRow(typed = false) {
    customSeq += 1;
    return {
        key: `${typed ? "typed" : "custom"}-${customSeq}`,
        product: "",
        sheen: "",
        role: "custom",
        gallons: "",
        notes: "",
        adjustment: "",
        orderedGallons: 0,
        offList: false,
    };
}
export function PaintEstimatesCard({ projectId, jobNumber, brushoutRows, updatedByName, importSources = [], paintVendor = "", }) {
    const [saved, setSaved] = useState([]);
    const [edits, setEdits] = useState({});
    const [removed, setRemoved] = useState(() => new Set());
    const [custom, setCustom] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [status, setStatus] = useState(null);
    const [lastMin, setLastMin] = useState({ count: 0, amount: 0 });
    const [products, setProducts] = useState([]);
    const [sheens, setSheens] = useState([]);
    const [importOpen, setImportOpen] = useState(false);
    const canImport = importSources.some((source) => source.items.length > 0);
    const { user } = useAuth();
    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [estimates, uncounted] = await Promise.all([
                loadPaintEstimates(projectId, jobNumber),
                loadLastMinUncounted(jobNumber).catch(() => ({ count: 0, amount: 0 })),
            ]);
            setSaved(estimates);
            setLastMin(uncounted);
            setEdits({});
            setRemoved(new Set());
            setCustom([]);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not load estimates");
        }
        finally {
            setLoading(false);
        }
    }, [projectId, jobNumber]);
    useEffect(() => {
        void load();
    }, [load]);
    useEffect(() => {
        let cancelled = false;
        void Promise.all([loadPaintProducts(user?.id, { includeHidden: true }), loadPaintSheens(user?.id)])
            .then(([nextProducts, nextSheens]) => {
            if (cancelled)
                return;
            setProducts(nextProducts);
            setSheens(nextSheens);
        })
            .catch(() => {
            if (!cancelled) {
                setProducts([]);
                setSheens([]);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [user?.id]);
    const rows = useMemo(() => {
        const merged = mergePaintEstimates(brushoutRows, saved).filter((row) => !removed.has(row.key));
        const mergedKeys = new Set(merged.map((row) => row.key));
        const extra = custom.filter((row) => !mergedKeys.has(row.key) && !removed.has(row.key));
        return [...merged, ...extra].map((row) => (edits[row.key] ? { ...row, ...edits[row.key] } : row));
    }, [brushoutRows, saved, edits, removed, custom]);
    const dirty = Object.keys(edits).length > 0 || removed.size > 0 || custom.length > 0;
    const totals = useMemo(() => {
        let estimated = 0;
        let ordered = 0;
        let adjustment = 0;
        for (const row of rows) {
            const gallons = parseEstimateGallons(row.gallons);
            const extra = parseAdjustmentGallons(row.adjustment) ?? 0;
            adjustment += extra;
            if (gallons === null)
                continue;
            estimated += gallons;
            ordered += row.orderedGallons;
        }
        return { estimated, ordered, adjustment };
    }, [rows]);
    function edit(row, patch) {
        setStatus(null);
        if (isUnsavedRow(row.key)) {
            setCustom((prev) => prev.map((item) => (item.key === row.key ? { ...item, ...patch } : item)));
            return;
        }
        setEdits((prev) => ({
            ...prev,
            [row.key]: {
                ...(prev[row.key] ?? { gallons: row.gallons, notes: row.notes, adjustment: row.adjustment }),
                ...patch,
            },
        }));
    }
    function editCustom(key, patch) {
        setStatus(null);
        setCustom((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
    }
    function catalogRole(productName) {
        const name = productName.trim().toLowerCase();
        const match = products.find((product) => product.product.trim().toLowerCase() === name);
        return match?.is_primer ? "primer" : "custom";
    }
    function sheenChoices(row) {
        const options = sheensForPaintProduct(products, row.product, sheens);
        const current = row.sheen.trim();
        if (current && !options.some((option) => option.toLowerCase() === current.toLowerCase())) {
            return [current, ...options];
        }
        return options;
    }
    function setCatalogProduct(row, productName) {
        const options = sheensForPaintProduct(products, productName, sheens);
        const kept = options.some((option) => option.toLowerCase() === row.sheen.trim().toLowerCase()) ? row.sheen : "";
        const role = catalogRole(productName);
        if (isUnsavedRow(row.key)) {
            editCustom(row.key, { product: productName, sheen: kept, role });
            return;
        }
        edit(row, { product: productName, sheen: kept, role });
    }
    function setCatalogSheen(row, sheen) {
        if (isUnsavedRow(row.key)) {
            editCustom(row.key, { sheen });
            return;
        }
        edit(row, { sheen });
    }
    function addFromSubmittal(items) {
        const taken = new Set(rows.map((row) => paintEstimateKey(row.product, row.sheen)));
        const added = estimateDraftsFromPaintItems(items, products, paintVendor, taken);
        setImportOpen(false);
        if (!added.length) {
            setStatus("Those products are already on the estimate.");
            return;
        }
        setCustom((prev) => [...prev, ...added]);
        setStatus(added.length === 1
            ? "Added 1 product. Enter the gallons, then save. A blank row is not kept."
            : `Added ${added.length} products. Enter the gallons, then save. Blank rows are not kept.`);
    }
    function remove(row) {
        setStatus(null);
        if (isUnsavedRow(row.key)) {
            setCustom((prev) => prev.filter((item) => item.key !== row.key));
            return;
        }
        setRemoved((prev) => new Set(prev).add(row.key));
    }
    async function onSave() {
        const bad = rows.find((row) => row.gallons.trim() && parseEstimateGallons(row.gallons) === null);
        if (bad) {
            setError(`Enter gallons as a number for ${bad.product || "the new product"}.`);
            return;
        }
        const badAdjustment = rows.find((row) => parseAdjustmentGallons(row.adjustment) === null);
        if (badAdjustment) {
            setError(`Enter the adjustment as a number for ${badAdjustment.product || "the new product"}.`);
            return;
        }
        setBusy(true);
        setError(null);
        try {
            await savePaintEstimates(projectId, jobNumber, rows, updatedByName);
            await load();
            setStatus("Estimates saved. Admin and super see them while ordering when Paint estimates is on.");
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Save failed");
        }
        finally {
            setBusy(false);
        }
    }
    return (_jsxs("section", { className: "card stack paint-estimates-card", children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsxs("div", { className: "stack gap-xs", children: [_jsx("h3", { children: "Estimated quantities" }), lastMin.count > 0 ? (_jsx("p", { className: "small paint-estimates-lastmin", children: lastMinUncountedLabel(lastMin, jobNumber) })) : null] }), !loading && rows.length > 0 ? (_jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn ghost", onClick: () => setImportOpen(true), disabled: busy || !canImport, children: "From paint submittal" }), _jsx("button", { type: "button", className: "btn ghost", onClick: () => setCustom((prev) => [...prev, emptyCustomRow()]), disabled: busy, children: "+ Add product" }), _jsx("button", { type: "button", className: "btn ghost", onClick: () => setCustom((prev) => [...prev, emptyCustomRow(true)]), disabled: busy, children: "+ Custom product" }), _jsx("button", { type: "button", className: `btn${dirty ? " btn-primary" : " btn-secondary"}`, onClick: () => void onSave(), disabled: busy || !dirty, children: busy ? "Saving…" : "Save estimates" })] })) : null] }), _jsx("datalist", { id: "paint-estimate-sheens", children: sheens.map((option) => (_jsx("option", { value: option }, option))) }), error && _jsx("div", { className: "banner banner-error", children: error }), status && !error && _jsx("div", { className: "banner banner-ok", children: status }), loading ? (_jsx("p", { className: "muted", children: "Loading\u2026" })) : rows.length === 0 ? (_jsxs("div", { className: "stack gap-xs", children: [_jsx("p", { className: "muted small", children: "No products yet. Bring in the whole paint submittal, or add one catalog or custom product. Brush-out lines are not required." }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => setImportOpen(true), disabled: busy || !canImport, children: "From paint submittal" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => setCustom((prev) => [...prev, emptyCustomRow()]), disabled: busy, children: "+ Add product" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => setCustom((prev) => [...prev, emptyCustomRow(true)]), disabled: busy, children: "+ Custom product" })] })] })) : (_jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table paint-estimates-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Product" }), _jsx("th", { children: "Sheen" }), _jsx("th", { className: "paint-estimates-num", children: "Estimate (gal)" }), _jsx("th", { className: "paint-estimates-num", children: "Ordered" }), _jsx("th", { className: "paint-estimates-num", children: "Adjust" }), _jsx("th", { className: "paint-estimates-num", children: "Left" }), _jsx("th", { children: "Notes" }), _jsx("th", { "aria-label": "Remove" })] }) }), _jsx("tbody", { children: rows.map((row) => {
                                const estimate = parseEstimateGallons(row.gallons);
                                const adjustment = parseAdjustmentGallons(row.adjustment) ?? 0;
                                const left = estimate === null ? null : estimate - row.orderedGallons - adjustment;
                                const isNew = isUnsavedRow(row.key);
                                const isTyped = row.key.startsWith("typed-");
                                const canPick = isNew || row.offList;
                                const productLabel = row.product ? getProductDisplay(products, row.product) : "";
                                const inCatalog = products.some((product) => product.product.trim().toLowerCase() === row.product.trim().toLowerCase());
                                const showTyped = isTyped || (products.length > 0 && row.offList && !inCatalog);
                                return (_jsxs("tr", { className: left !== null && left < 0 ? "paint-estimates-over" : undefined, children: [_jsx("td", { children: showTyped ? (_jsx("input", { className: "input", value: row.product, placeholder: "Custom product", "aria-label": "Custom product", onChange: (e) => edit(row, { product: e.target.value, role: "custom" }) })) : canPick ? (_jsxs("div", { className: "paint-estimates-product-pick", children: [_jsx(PaintProductSelect, { value: productLabel, products: products, ariaLabel: "Product", onChange: (productName) => setCatalogProduct(row, productName) }), row.role === "primer" ? _jsx("span", { className: "paint-estimates-tag", children: "Primer" }) : null, row.offList ? (_jsx("span", { className: "paint-estimates-tag paint-estimates-tag--muted", children: "Not on brush-outs" })) : null] })) : (_jsxs("span", { className: "paint-estimates-product", children: [row.product, row.role === "primer" ? _jsx("span", { className: "paint-estimates-tag", children: "Primer" }) : null] })) }), _jsx("td", { children: showTyped ? (_jsx("input", { className: "input", value: row.sheen, placeholder: "Sheen", "aria-label": "Sheen", list: "paint-estimate-sheens", onChange: (e) => edit(row, { sheen: e.target.value }) })) : canPick ? (_jsxs("select", { className: "paint-field-select", value: row.sheen, "aria-label": "Sheen", title: row.sheen || "Any sheen", onChange: (e) => setCatalogSheen(row, e.target.value), children: [_jsx("option", { value: "", children: "Any" }), sheenChoices(row).map((option) => (_jsx("option", { value: option, children: option }, option)))] })) : (row.sheen || _jsx("span", { className: "muted", children: "Any" })) }), _jsx("td", { className: "paint-estimates-num", children: _jsx("input", { className: "input paint-estimates-input", inputMode: "decimal", value: row.gallons, placeholder: "\u2014", "aria-label": `Estimated gallons for ${row.product} ${row.sheen}`.trim(), onChange: (e) => edit(row, { gallons: e.target.value }) }) }), _jsx("td", { className: "paint-estimates-num", children: gallonsLabel(row.orderedGallons) }), _jsx("td", { className: "paint-estimates-num", children: _jsx("input", { className: "input paint-estimates-input", inputMode: "decimal", value: row.adjustment, placeholder: "0", title: "Gallons ordered outside Field Tools. Use a negative number to subtract.", "aria-label": `Adjustment gallons for ${row.product} ${row.sheen}`.trim(), onChange: (e) => edit(row, { adjustment: e.target.value }) }) }), _jsx("td", { className: "paint-estimates-num", children: left === null ? (_jsx("span", { className: "muted", children: "\u2014" })) : left < 0 ? (_jsxs("span", { className: "paint-estimates-over-text", children: [gallonsLabel(-left), " over"] })) : (gallonsLabel(left)) }), _jsx("td", { children: _jsx("input", { className: "input", value: row.notes, "aria-label": `Notes for ${row.product}`, onChange: (e) => edit(row, { notes: e.target.value }) }) }), _jsx("td", { children: isNew || row.offList ? (_jsx("button", { type: "button", className: "btn ghost btn-sm", "aria-label": `Remove ${row.product || "row"}`, onClick: () => remove(row), children: "\u00D7" })) : null })] }, row.key));
                            }) }), _jsx("tfoot", { children: _jsxs("tr", { children: [_jsx("td", { colSpan: 2, children: "Total" }), _jsx("td", { className: "paint-estimates-num", children: gallonsLabel(totals.estimated) }), _jsx("td", { className: "paint-estimates-num", children: gallonsLabel(totals.ordered) }), _jsx("td", { className: "paint-estimates-num", children: gallonsLabel(totals.adjustment) }), _jsx("td", { className: "paint-estimates-num", children: totals.estimated - totals.ordered - totals.adjustment < 0
                                            ? `${gallonsLabel(totals.ordered + totals.adjustment - totals.estimated)} over`
                                            : gallonsLabel(totals.estimated - totals.ordered - totals.adjustment) }), _jsx("td", { colSpan: 2 })] }) })] }) })), importOpen ? (_jsx(ImportApprovedBrushoutsModal, { sources: importSources, existingRows: [], title: "Add products from the paint submittal", intro: "Pick the finishes to estimate. Each product and sheen is added once, with its primer. This does not create brush-out lines.", confirmLabel: (count) => `Add ${count} to the estimate`, onConfirm: addFromSubmittal, onClose: () => setImportOpen(false) })) : null] }));
}
