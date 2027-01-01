import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { brushoutImportDisplayLine, brushoutImportLineDetail, defaultApprovedBrushoutImportSelection, pickDefaultBrushoutImportSourceId, } from "../../lib/approvedBrushouts";
function statusClass(status) {
    if (status === "on_list")
        return "brushout-status-pill brushout-status-pill--added";
    if (status === "revised")
        return "brushout-status-pill brushout-status-pill--revised";
    return "brushout-status-pill brushout-status-pill--import-new";
}
function statusLabel(status, previousColor) {
    if (status === "on_list")
        return "Already added";
    if (status === "revised")
        return previousColor ? `Revised · was ${previousColor}` : "Revised";
    return "New";
}
export function ImportApprovedBrushoutsModal({ sources, existingRows, busy = false, title = "Import from paint submittal", intro = "Choose a saved submittal package, then pick which finishes to add. The primer stays on that finish line.", confirmLabel = (count) => `Add ${count} to list`, onConfirm, onClose, }) {
    const [sourceId, setSourceId] = useState(() => pickDefaultBrushoutImportSourceId(sources, existingRows));
    const activeSource = sources.find((s) => s.id === sourceId) ?? sources[0];
    const items = activeSource?.items ?? [];
    const rows = useMemo(() => items.map((item, index) => {
        const detail = brushoutImportLineDetail(item, existingRows);
        return {
            index,
            item,
            line: brushoutImportDisplayLine(item),
            status: detail.status,
            previousColor: detail.previousColor,
        };
    }), [items, existingRows]);
    const colorRows = rows.filter((r) => r.line);
    const newCount = colorRows.filter((r) => r.status === "new").length;
    const revisedCount = colorRows.filter((r) => r.status === "revised").length;
    const availableCount = newCount + revisedCount;
    const allAlreadyAdded = colorRows.length > 0 && availableCount === 0;
    const [selected, setSelected] = useState(() => defaultApprovedBrushoutImportSelection(items, existingRows));
    useEffect(() => {
        const nextItems = sources.find((s) => s.id === sourceId)?.items ?? sources[0]?.items ?? [];
        setSelected(defaultApprovedBrushoutImportSelection(nextItems, existingRows));
    }, [sourceId, sources, existingRows]);
    function toggle(index) {
        const row = colorRows.find((r) => r.index === index);
        if (!row || row.status === "on_list")
            return;
        setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(index))
                next.delete(index);
            else
                next.add(index);
            return next;
        });
    }
    function selectPreset(mode) {
        if (mode === "available") {
            setSelected(new Set(colorRows.filter((r) => r.status !== "on_list").map((r) => r.index)));
            return;
        }
        if (mode === "revised") {
            setSelected(new Set(colorRows.filter((r) => r.status === "revised").map((r) => r.index)));
            return;
        }
        setSelected(new Set(colorRows.filter((r) => r.status === "new").map((r) => r.index)));
    }
    const selectedCount = colorRows.filter((r) => r.status !== "on_list" && selected.has(r.index)).length;
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack brushouts-send-modal", role: "dialog", "aria-labelledby": "import-approved-brushouts-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "import-approved-brushouts-title", children: title }), _jsx("p", { className: "muted small", children: intro }), sources.length > 1 ? (_jsxs("label", { className: "stack gap-xs", children: [_jsx("span", { className: "label", children: "Import from" }), _jsx("select", { className: "input", value: sourceId, disabled: busy, onChange: (e) => setSourceId(e.target.value), children: sources.map((source) => (_jsx("option", { value: source.id, children: source.label }, source.id))) })] })) : activeSource ? (_jsxs("p", { className: "muted small", children: ["Source: ", _jsx("strong", { children: activeSource.label })] })) : null, allAlreadyAdded ? (_jsxs("div", { className: "brushouts-import-empty", children: [_jsxs("p", { className: "brushouts-import-empty-title", children: ["All ", colorRows.length, " finishes are already on the list"] }), _jsx("p", { className: "muted small", children: "Import again to refresh primer fields on those lines. No new lines are added." })] })) : (_jsxs(_Fragment, { children: [colorRows.length > 0 ? (_jsxs("div", { className: "row-gap wrap brushouts-send-presets", children: [_jsxs("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: busy || newCount === 0, onClick: () => selectPreset("new"), children: ["New only (", newCount, ")"] }), _jsxs("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: busy || revisedCount === 0, onClick: () => selectPreset("revised"), children: ["Revised only (", revisedCount, ")"] }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: busy || availableCount === 0, onClick: () => selectPreset("available"), children: "Select all available" })] })) : null, _jsx("div", { className: "brushouts-send-list", role: "list", children: !sources.length ? (_jsx("p", { className: "muted small", children: "No paint colors found on the paint tab or in submittal history." })) : colorRows.length === 0 ? (_jsx("p", { className: "muted small", children: "This package has no lines with colors." })) : (colorRows.map(({ index, line, status, previousColor }) => (_jsxs("label", { className: `brushouts-send-row check${status === "on_list" ? " is-added" : ""}`, role: "listitem", children: [_jsx("input", { type: "checkbox", checked: status === "on_list" || selected.has(index), disabled: busy || status === "on_list", onChange: () => toggle(index) }), _jsx("span", { className: "brushouts-send-row-main", children: _jsx("span", { className: "brushouts-send-color", children: line }) }), _jsx("span", { className: statusClass(status), children: statusLabel(status, previousColor) })] }, `${sourceId}-${index}`)))) })] })), _jsx("div", { className: "row-gap wrap", children: allAlreadyAdded ? (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: busy || colorRows.length === 0, onClick: () => onConfirm(colorRows.map((r) => r.item)), children: busy ? "Updating…" : "Update primers" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: busy, onClick: onClose, children: "Close" })] })) : (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: busy || selectedCount === 0, onClick: () => onConfirm(colorRows.filter((r) => r.status !== "on_list" && selected.has(r.index)).map((r) => r.item)), children: busy ? "Adding…" : confirmLabel(selectedCount) }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: busy, onClick: onClose, children: "Cancel" })] })) })] }) }));
}
