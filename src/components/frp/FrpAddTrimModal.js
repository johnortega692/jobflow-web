import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { frpManufacturersWithTrims, frpTrimProducts } from "../../lib/frpCatalog";
import { emptyFrpItem } from "../../types/tradeDocuments";
export function FrpAddTrimModal({ catalog, onAdd, onClose }) {
    const manufacturers = useMemo(() => frpManufacturersWithTrims(catalog), [catalog]);
    const [manufacturer, setManufacturer] = useState(manufacturers[0] ?? "");
    const [selected, setSelected] = useState({});
    const trimProducts = manufacturer ? frpTrimProducts(catalog, manufacturer) : [];
    function toggleProduct(product, checked) {
        setSelected((prev) => ({ ...prev, [product]: checked }));
    }
    function onManufacturerChange(next) {
        setManufacturer(next);
        setSelected({});
    }
    function onConfirm() {
        const picks = trimProducts.filter((p) => selected[p]);
        if (!picks.length)
            return;
        onAdd(picks.map((product) => ({
            ...emptyFrpItem(),
            manufacturer,
            product,
            unit: "LF",
        })));
        onClose();
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack", role: "dialog", "aria-labelledby": "frp-add-trim-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "frp-add-trim-title", children: "Add trim items" }), _jsx("p", { className: "muted small", children: "Select a manufacturer, then check the trim products to add." }), !manufacturers.length ? (_jsx("p", { className: "muted", children: "No manufacturers have trim products configured." })) : (_jsxs(_Fragment, { children: [_jsxs("label", { children: ["Manufacturer", _jsx("select", { value: manufacturer, onChange: (e) => onManufacturerChange(e.target.value), children: manufacturers.map((m) => (_jsx("option", { value: m, children: m }, m))) })] }), _jsx("div", { className: "stack frp-trim-list", children: trimProducts.map((product) => (_jsxs("label", { className: "checkbox-row", children: [_jsx("input", { type: "checkbox", checked: Boolean(selected[product]), onChange: (e) => toggleProduct(product, e.target.checked) }), product] }, product))) })] })), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !manufacturers.length, onClick: onConfirm, children: "Add selected" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
