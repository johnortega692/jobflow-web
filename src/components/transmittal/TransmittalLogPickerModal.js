import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
export function TransmittalLogPickerModal({ rows, labelFor, initiallyPicked, onAdd, onClose }) {
    const [picked, setPicked] = useState(() => new Set(initiallyPicked ?? rows.map((row) => row.id)));
    function toggle(id) {
        setPicked((prev) => {
            const next = new Set(prev);
            if (next.has(id))
                next.delete(id);
            else
                next.add(id);
            return next;
        });
    }
    const selected = rows.filter((row) => picked.has(row.id));
    const allOn = rows.length > 0 && selected.length === rows.length;
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack", role: "dialog", "aria-labelledby": "transmittal-log-picker-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "transmittal-log-picker-title", children: "From the submittal log" }), _jsx("p", { className: "muted small", children: "Select log rows to add as enclosures." }), !rows.length ? (_jsx("p", { className: "muted", children: "The submittal log has no rows yet." })) : (_jsxs("ul", { className: "transmittal-sheet-pick-list", children: [_jsx("li", { children: _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: allOn, onChange: () => setPicked(allOn ? new Set() : new Set(rows.map((row) => row.id))) }), "Select all"] }) }), rows.map((row) => (_jsx("li", { children: _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: picked.has(row.id), onChange: () => toggle(row.id) }), labelFor(row)] }) }, row.id)))] })), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !selected.length, onClick: () => onAdd(selected), children: "Add selected" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
