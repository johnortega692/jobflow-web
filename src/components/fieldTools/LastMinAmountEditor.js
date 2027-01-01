import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { lastMinAmountText, lastMinPlacedAmountText, parseLastMinAmount, saveLastMinAmount } from "../../lib/fieldToolsPoTracker";
export function LastMinAmountEditor({ orderId, payload, canEdit, onSaved }) {
    const saved = lastMinAmountText(payload);
    const placed = lastMinPlacedAmountText(payload);
    const [amount, setAmount] = useState(saved);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [status, setStatus] = useState(null);
    const dirty = amount.trim() !== saved;
    async function onSave() {
        const value = parseLastMinAmount(amount);
        if (value == null) {
            setError("Enter the receipt total, like 119.63.");
            setStatus(null);
            return;
        }
        setBusy(true);
        setError(null);
        setStatus(null);
        try {
            const savedAmount = await saveLastMinAmount(orderId, value);
            setAmount(savedAmount);
            onSaved(savedAmount);
            setStatus("Invoice saved. It counts on the material budget.");
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not save the total.");
        }
        finally {
            setBusy(false);
        }
    }
    return (_jsxs("div", { className: "field-tools-order-cart", id: "last-min-amount", children: [_jsx("p", { className: "field-tools-order-cart-title", children: "Receipt total" }), _jsx("p", { className: "muted small", children: "Order placed is the total submitted with the order. The invoice amount counts on the material budget. Sales tax is not added again." }), error ? _jsx("div", { className: "banner banner-error", children: error }) : null, _jsxs("div", { className: "last-min-paint-row", children: [_jsx("span", { children: "Order placed" }), _jsx("strong", { children: placed ? `$${placed}` : "—" })] }), _jsxs("div", { className: "last-min-paint-row", children: [_jsx("label", { htmlFor: "last-min-amount-input", children: "Invoice amount" }), canEdit ? (_jsx("input", { id: "last-min-amount-input", className: "input", inputMode: "decimal", value: amount, placeholder: "0.00", "aria-label": "Last-Min invoice amount", disabled: busy, onChange: (e) => {
                            setAmount(e.target.value);
                            setStatus(null);
                        } })) : (_jsx("span", { children: saved ? `$${saved}` : "—" }))] }), canEdit ? (_jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: busy || !dirty, onClick: () => void onSave(), children: busy ? "Saving…" : "Save invoice" }), status ? _jsx("p", { className: "muted small", children: status }) : null] })) : null] }));
}
