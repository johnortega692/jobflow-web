import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { findMatCodeForProduct, matCodeDisplay, stripProductPrefix, trackProductsForType, } from "../../lib/trackCatalog";
const TRACK_TYPES = ["Track", "Infill"];
const FWP_UNITS = ["LF", "EA"];
function qtyInputValue(raw) {
    return raw.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
}
export function TrackItemRow({ item, index, total, catalog, usage, dragging, dragOver, onChange, onRemove, onDragStart, onDragOver, onDragLeave, onDrop, onDragEnd, }) {
    const productOptions = item.type ? trackProductsForType(catalog, item.type, usage) : [];
    const unitValue = (FWP_UNITS.includes((item.unit?.trim() || "LF"))
        ? item.unit?.trim() || "LF"
        : "LF");
    function onTypeChange(type) {
        onChange({ type, product: "", mat_code: "" });
    }
    function onProductChange(display) {
        const product = stripProductPrefix(display);
        const matCode = findMatCodeForProduct(catalog, product);
        onChange({ product: display, mat_code: matCode });
    }
    return (_jsx("div", { className: `fwp-item-block${dragging ? " fwp-item-block--dragging" : ""}${dragOver ? " fwp-item-block--dragover" : ""}`, "data-index": index, onDragOver: onDragOver, onDragLeave: onDragLeave, onDrop: (e) => {
            e.preventDefault();
            onDrop();
        }, children: _jsxs("div", { className: "fwp-item-row", role: "row", children: [_jsx("button", { type: "button", className: "fwp-row-handle", draggable: true, "aria-label": `Reorder row ${index + 1}`, title: "Drag to reorder", onDragStart: (e) => {
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", String(index));
                        onDragStart();
                    }, onDragEnd: onDragEnd, children: "\u283F" }), _jsx("label", { className: "fwp-check", role: "cell", children: _jsx("input", { type: "checkbox", checked: item.order, onChange: (e) => onChange({ order: e.target.checked }), "aria-label": `Order row ${index + 1}` }) }), _jsx("div", { className: "fwp-col fwp-col-type", role: "cell", children: _jsxs("select", { value: item.type, onChange: (e) => onTypeChange(e.target.value), "aria-label": `Type row ${index + 1}`, children: [_jsx("option", { value: "", children: "\u2014" }), TRACK_TYPES.map((t) => (_jsx("option", { value: t, children: t }, t)))] }) }), _jsx("div", { className: "fwp-col fwp-col-product", role: "cell", children: _jsxs("select", { value: item.product, onChange: (e) => onProductChange(e.target.value), disabled: !item.type, "aria-label": `Product row ${index + 1}`, children: [_jsx("option", { value: "", children: "\u2014" }), productOptions.map((opt) => (_jsx("option", { value: opt.display, children: opt.display }, `${opt.matCode}-${opt.product}`)))] }) }), _jsx("div", { className: "fwp-col fwp-col-code", role: "cell", children: _jsx("input", { value: item.mat_code ? matCodeDisplay(item.mat_code, catalog) : "", readOnly: true, tabIndex: -1, "aria-readonly": "true", "aria-label": `Mat code row ${index + 1}` }) }), _jsxs("div", { className: "fwp-qty-group", role: "cell", children: [_jsx("input", { className: "fwp-qty-input", inputMode: "decimal", value: item.quantity, placeholder: "Qty", onChange: (e) => onChange({ quantity: qtyInputValue(e.target.value) }), "aria-label": `Quantity row ${index + 1}` }), _jsx("select", { className: "fwp-unit-select", value: unitValue, onChange: (e) => onChange({ unit: e.target.value }), "aria-label": `Unit row ${index + 1}`, children: FWP_UNITS.map((u) => (_jsx("option", { value: u, children: u }, u))) })] }), _jsx("div", { className: "fwp-row-actions", role: "cell", children: _jsx("button", { type: "button", className: "btn btn-icon btn-small btn-danger-soft", onClick: onRemove, disabled: total <= 1, title: "Remove row", "aria-label": `Remove row ${index + 1}`, children: "\u00D7" }) })] }) }));
}
