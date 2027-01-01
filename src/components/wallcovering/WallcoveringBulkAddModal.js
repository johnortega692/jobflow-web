import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { wcRowAutoLabel } from "../../lib/wcItemLabels";
import { emptyWallcoveringItem } from "../../types/tradeDocuments";
export function WallcoveringBulkAddModal({ autoLabel, nextAutoLabelIndex, onAdd, onClose, }) {
    const [count, setCount] = useState("1");
    const [prefix, setPrefix] = useState("");
    const [startAt, setStartAt] = useState("1");
    const [manufacturer, setManufacturer] = useState("");
    const [product, setProduct] = useState("");
    const [color, setColor] = useState("");
    const [qty, setQty] = useState("");
    const [unit, setUnit] = useState("LY");
    const [notes, setNotes] = useState("");
    const [error, setError] = useState(null);
    const preview = useMemo(() => {
        const num = parseInt(count, 10);
        if (!Number.isFinite(num) || num <= 0)
            return null;
        const start = parseInt(startAt, 10) || 1;
        const usePrefix = prefix.trim().length > 0;
        let firstLabel;
        let lastLabel;
        if (usePrefix) {
            firstLabel = `${prefix}${start}`;
            lastLabel = `${prefix}${start + num - 1}`;
        }
        else if (autoLabel) {
            firstLabel = wcRowAutoLabel(nextAutoLabelIndex);
            lastLabel = wcRowAutoLabel(nextAutoLabelIndex + num - 1);
        }
        else {
            firstLabel = String(start);
            lastLabel = String(start + num - 1);
        }
        const labelPart = num === 1 ? `Creates ${firstLabel}` : `Creates ${firstLabel} … ${lastLabel}`;
        const parts = [labelPart];
        if (manufacturer.trim())
            parts.push(manufacturer.trim());
        if (product.trim())
            parts.push(product.trim());
        if (color.trim())
            parts.push(color.trim());
        if (qty.trim())
            parts.push(`${qty.trim()} ${unit}`);
        return parts.join(" · ");
    }, [
        autoLabel,
        color,
        count,
        manufacturer,
        nextAutoLabelIndex,
        prefix,
        product,
        qty,
        startAt,
        unit,
    ]);
    function submit() {
        const num = parseInt(count, 10);
        if (!Number.isFinite(num) || num <= 0) {
            setError("Enter a positive number of items.");
            return;
        }
        const start = parseInt(startAt, 10) || 1;
        const usePrefix = prefix.trim().length > 0;
        const items = [];
        for (let i = 0; i < num; i++) {
            let label;
            if (usePrefix) {
                label = `${prefix}${start + i}`;
            }
            else if (autoLabel) {
                label = wcRowAutoLabel(nextAutoLabelIndex + i);
            }
            else {
                label = String(start + i);
            }
            items.push({
                ...emptyWallcoveringItem(),
                label,
                manufacturer,
                product,
                color,
                qty: qty.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1"),
                unit,
                notes,
            });
        }
        onAdd(items, { turnOffAutoLabel: usePrefix });
        onClose();
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack paint-bulk-add", role: "dialog", "aria-labelledby": "wc-bulk-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "wc-bulk-title", children: "Add multiple wallcovering items" }), _jsxs("label", { children: ["Number of items", _jsx("input", { type: "number", min: 1, value: count, onChange: (e) => setCount(e.target.value) })] }), _jsxs("div", { className: "row-gap", children: [_jsxs("label", { className: "flex-1", children: ["Label prefix", _jsx("input", { value: prefix, onChange: (e) => setPrefix(e.target.value), placeholder: "W-" })] }), _jsxs("label", { children: ["Start at", _jsx("input", { type: "number", min: 1, value: startAt, onChange: (e) => setStartAt(e.target.value) })] })] }), _jsxs("label", { children: ["Manufacturer (applied to all)", _jsx("input", { value: manufacturer, onChange: (e) => setManufacturer(e.target.value) })] }), _jsxs("label", { children: ["Product (applied to all)", _jsx("input", { value: product, onChange: (e) => setProduct(e.target.value) })] }), _jsxs("label", { children: ["Color / Pattern (applied to all)", _jsx("input", { value: color, onChange: (e) => setColor(e.target.value) })] }), _jsxs("div", { className: "row-gap", children: [_jsxs("label", { children: ["Qty", _jsx("input", { inputMode: "decimal", value: qty, onChange: (e) => setQty(e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1")) })] }), _jsxs("label", { children: ["Unit", _jsx("select", { value: unit, onChange: (e) => setUnit(e.target.value), children: ["LY", "SY", "RL", "EA"].map((u) => (_jsx("option", { value: u, children: u }, u))) })] })] }), _jsxs("label", { children: ["Notes", _jsx("input", { value: notes, onChange: (e) => setNotes(e.target.value), placeholder: "Notes" })] }), preview && _jsx("p", { className: "muted small paint-bulk-preview", children: preview }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: "row-gap", children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: submit, children: "Add items" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
