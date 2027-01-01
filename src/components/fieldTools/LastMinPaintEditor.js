import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { listProjectBrushouts } from "../../lib/approvedBrushouts";
import { lastMinPaintFormRows, lastMinPaintGallons, listPaintEstimateNames, parseLastMinPaintGallons, saveLastMinPaint, } from "../../lib/paintEstimates";
function rowLabel(row) {
    return [row.product, row.sheen].filter(Boolean).join(" · ");
}
export function LastMinPaintEditor({ orderId, projectId, payload, canEdit, onSaved }) {
    const [rows, setRows] = useState([]);
    const [gallons, setGallons] = useState({});
    const [savedGallons, setSavedGallons] = useState({});
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [status, setStatus] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        void Promise.all([listProjectBrushouts(projectId), listPaintEstimateNames(projectId).catch(() => [])])
            .then(([brushouts, names]) => {
            if (cancelled)
                return;
            const nextRows = lastMinPaintFormRows(brushouts, names, payload);
            const nextGallons = lastMinPaintGallons(payload);
            setRows(nextRows);
            setGallons(nextGallons);
            setSavedGallons(nextGallons);
        })
            .catch((e) => {
            if (!cancelled)
                setError(e instanceof Error ? e.message : "Could not load paint products.");
        })
            .finally(() => {
            if (!cancelled)
                setLoading(false);
        });
        return () => {
            cancelled = true;
        };
        // Reload when the saved receipt paint changes, not on each keystroke.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderId, projectId, JSON.stringify(lastMinPaintGallons(payload))]);
    const dirty = useMemo(() => {
        const keys = new Set([...Object.keys(gallons), ...Object.keys(savedGallons)]);
        for (const key of keys) {
            if ((gallons[key] ?? "").trim() !== (savedGallons[key] ?? "").trim())
                return true;
        }
        return false;
    }, [gallons, savedGallons]);
    async function onSave() {
        const lines = [];
        for (const row of rows) {
            const text = (gallons[row.key] ?? "").trim();
            if (!text || Number(text) === 0)
                continue;
            const value = parseLastMinPaintGallons(text);
            if (value === null) {
                setError(`Enter gallons as a number for ${row.product}.`);
                setStatus(null);
                return;
            }
            lines.push({ product: row.product, sheen: row.sheen, gallons: value });
        }
        setBusy(true);
        setError(null);
        setStatus(null);
        try {
            const saved = await saveLastMinPaint(orderId, lines);
            const nextGallons = {};
            for (const line of lines) {
                const row = rows.find((item) => item.product === line.product && item.sheen === line.sheen);
                if (row)
                    nextGallons[row.key] = String(line.gallons);
            }
            setGallons(nextGallons);
            setSavedGallons(nextGallons);
            onSaved(saved);
            setStatus(lines.length ? "Paint gallons saved. They count on the paint estimate." : "Paint gallons cleared.");
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not save paint.");
        }
        finally {
            setBusy(false);
        }
    }
    const visibleRows = canEdit ? rows : rows.filter((row) => (savedGallons[row.key] ?? "").trim());
    return (_jsxs("div", { className: "field-tools-order-cart", id: "last-min-paint", children: [_jsx("p", { className: "field-tools-order-cart-title", children: "Paint on this receipt" }), _jsx("p", { className: "muted small", children: "Gallons count toward the job's paint estimate. The receipt amount still counts on the material budget." }), loading ? _jsx("p", { className: "muted small", children: "Loading paint products\u2026" }) : null, error ? _jsx("div", { className: "banner banner-error", children: error }) : null, !loading && visibleRows.length === 0 ? (_jsx("p", { className: "muted small", children: canEdit
                    ? "This job has no approved brush-outs yet, so there's no paint to enter."
                    : "No paint gallons on this receipt." })) : null, visibleRows.length > 0 ? (_jsx("div", { className: "last-min-paint-list", children: visibleRows.map((row) => {
                    const inputId = `last-min-gal-${row.key}`;
                    return (_jsxs("div", { className: "last-min-paint-row", children: [_jsxs("label", { htmlFor: inputId, children: [_jsx("span", { children: rowLabel(row) }), row.primer ? _jsx("span", { className: "last-min-paint-primer", children: "Primer" }) : null] }), canEdit ? (_jsx("input", { id: inputId, className: "input", inputMode: "decimal", value: gallons[row.key] ?? "", placeholder: "0", "aria-label": `Gallons of ${rowLabel(row)}`, disabled: busy, onChange: (e) => {
                                    setGallons((current) => ({ ...current, [row.key]: e.target.value }));
                                    setStatus(null);
                                } })) : (_jsxs("span", { children: [savedGallons[row.key], " gal"] }))] }, row.key));
                }) })) : null, canEdit && visibleRows.length > 0 ? (_jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: busy || !dirty, onClick: () => void onSave(), children: busy ? "Saving…" : "Save paint" }), status ? _jsx("p", { className: "muted small", children: status }) : null] })) : null] }));
}
