import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { PAINT_VENDOR_OPTIONS } from "../../types/tradeDocuments";
export function BrushoutsVendorModal({ action, initialVendor, busy = false, onConfirm, onClose, }) {
    const [vendor, setVendor] = useState(PAINT_VENDOR_OPTIONS.includes(initialVendor)
        ? initialVendor
        : "PPG");
    const title = action === "add" ? "Add to BrushOuts" : "Copy BrushOuts row";
    const confirmLabel = action === "add" ? (busy ? "Sending…" : "Add BrushOuts") : "Copy";
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack", role: "dialog", "aria-labelledby": "brushouts-vendor-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "brushouts-vendor-title", children: title }), _jsx("p", { className: "muted small", children: "Choose the paint vendor for this brush-out row. It is included in the sheet export." }), _jsxs("label", { children: ["Paint vendor", _jsx("select", { value: vendor, onChange: (e) => setVendor(e.target.value), children: PAINT_VENDOR_OPTIONS.map((v) => (_jsx("option", { value: v, children: v }, v))) })] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: `btn ${action === "add" ? "btn-warning" : "btn-primary"}`, disabled: busy, onClick: () => onConfirm(vendor), children: confirmLabel }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: busy, onClick: onClose, children: "Cancel" })] })] }) }));
}
