import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { Link } from "react-router-dom";
function prepToPaintItems(prep) {
    return (prep.paint_items ?? []).map((item) => ({
        label: item.label ?? "",
        floor: item.floor ?? "",
        manufacturer: item.manufacturer ?? "",
        color: item.color ?? "",
        product: item.product ?? "",
        sheen: item.sheen ?? "",
        previous_color: item.previous_color ?? "",
    }));
}
export function ImportBrushoutPrepModal({ preps, onImport, onClose }) {
    const [selectedId, setSelectedId] = useState(preps[0]?.prep_id ?? "");
    const [mode, setMode] = useState("replace");
    const selected = preps.find((p) => p.prep_id === selectedId);
    function submit() {
        const prep = preps.find((p) => p.prep_id === selectedId);
        if (!prep)
            return;
        const items = prepToPaintItems(prep);
        onImport(items, mode === "replace", {
            prep_id: prep.prep_id,
            site_location: prep.site_location,
            gc: prep.gc,
            internal_reference: prep.internal_reference,
            emailed_date: prep.emailed_date,
        });
        onClose();
    }
    if (!preps.length) {
        return (_jsx("div", { className: "modal-backdrop", onClick: onClose, children: _jsxs("div", { className: "modal card stack", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { children: "Import request" }), _jsxs("p", { className: "muted", children: ["No open brush-out requests. Create one on the", " ", _jsx(Link, { to: "/brush-out-request", children: "Brush-out request" }), " page, save it, then import here."] }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Close" })] }) }));
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack paint-prep-modal", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { children: "Import request" }), _jsx("p", { className: "muted small", children: "Import paint lines from a saved brush-out request into this job's paint submittals." }), _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table compact selectable", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", {}), _jsx("th", { children: "ID" }), _jsx("th", { children: "Internal ref" }), _jsx("th", { children: "Site" }), _jsx("th", { children: "Lines" }), _jsx("th", { children: "Status" })] }) }), _jsx("tbody", { children: preps.map((p) => (_jsxs("tr", { className: selectedId === p.prep_id ? "selected" : "", onClick: () => setSelectedId(p.prep_id), children: [_jsx("td", { children: _jsx("input", { type: "radio", name: "prep", checked: selectedId === p.prep_id, onChange: () => setSelectedId(p.prep_id) }) }), _jsx("td", { children: p.prep_id }), _jsx("td", { children: p.internal_reference }), _jsx("td", { children: p.site_location }), _jsx("td", { children: p.line_count ?? p.paint_items?.length ?? 0 }), _jsx("td", { children: p.status })] }, p.prep_id))) })] }) }), _jsxs("div", { className: "row-gap", children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", checked: mode === "replace", onChange: () => setMode("replace") }), "Replace existing rows"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "radio", checked: mode === "append", onChange: () => setMode("append") }), "Append to list"] })] }), selected && (_jsxs("p", { className: "muted small", children: ["Will import ", prepToPaintItems(selected).length, " line(s) from ", selected.prep_id, "."] })), _jsxs("div", { className: "row-gap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !selectedId, onClick: submit, children: "Import" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
