import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { formatMaterialDollars } from "../../lib/materialOrderSpend";
import { listFieldOrderTotals, parseLastMinAmount, saveFieldOrderInvoice } from "../../lib/fieldToolsPoTracker";
export function FieldOrderInvoiceEditor({ orderId, jobNumber, canEdit, onSaved }) {
    const [money, setMoney] = useState(null);
    const [amount, setAmount] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [status, setStatus] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        void listFieldOrderTotals(jobNumber)
            .then((rows) => {
            if (cancelled)
                return;
            const row = rows.find((item) => item.orderId === orderId) ?? null;
            setMoney(row);
            setAmount(row ? (row.invoice ?? row.placed).toFixed(2) : "");
        })
            .catch((e) => {
            if (!cancelled)
                setError(e instanceof Error ? e.message : "Could not load the order total.");
        })
            .finally(() => {
            if (!cancelled)
                setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [jobNumber, orderId]);
    const saved = money ? (money.invoice ?? money.placed).toFixed(2) : "";
    const dirty = amount.trim() !== saved;
    async function onSave() {
        const value = parseLastMinAmount(amount);
        if (value == null || !money) {
            setError("Enter the invoice amount, like 119.63.");
            setStatus(null);
            return;
        }
        setBusy(true);
        setError(null);
        setStatus(null);
        try {
            const savedAmount = await saveFieldOrderInvoice(orderId, value);
            const next = { ...money, invoice: Number(savedAmount) };
            setMoney(next);
            setAmount(savedAmount);
            onSaved(next);
            setStatus("Invoice saved. It replaces this order on the material budget.");
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not save the invoice.");
        }
        finally {
            setBusy(false);
        }
    }
    return (_jsxs("div", { className: "field-tools-order-cart", id: "field-order-invoice", children: [_jsx("p", { className: "field-tools-order-cart-title", children: "Order total" }), _jsx("p", { className: "muted small", children: "Order placed is the catalog total for this order, with sales tax. The invoice amount replaces it on the material budget." }), loading ? _jsx("p", { className: "muted small", children: "Loading order total\u2026" }) : null, error ? _jsx("div", { className: "banner banner-error", children: error }) : null, money ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "last-min-paint-row", children: [_jsx("span", { children: "Order placed" }), _jsx("strong", { children: formatMaterialDollars(money.placed) })] }), money.unpriced > 0 ? (_jsxs("p", { className: "muted small", children: [money.unpriced, " item", money.unpriced === 1 ? "" : "s", " ", money.unpriced === 1 ? "has" : "have", " no catalog price, so ", money.unpriced === 1 ? "it is" : "they are", " not in Order placed."] })) : null, canEdit ? (_jsxs("div", { className: "last-min-paint-row", children: [_jsx("label", { htmlFor: "field-order-invoice-input", children: "Invoice amount" }), _jsx("input", { id: "field-order-invoice-input", className: "input", inputMode: "decimal", value: amount, placeholder: "0.00", "aria-label": "Field order invoice amount", disabled: busy, onChange: (e) => {
                                    setAmount(e.target.value);
                                    setStatus(null);
                                } })] })) : money.invoice != null ? (_jsxs("div", { className: "last-min-paint-row", children: [_jsx("span", { children: "Invoice amount" }), _jsx("strong", { children: formatMaterialDollars(money.invoice) })] })) : null, canEdit ? (_jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: busy || !dirty, onClick: () => void onSave(), children: busy ? "Saving…" : "Save invoice" }), status ? _jsx("p", { className: "muted small", children: status }) : null] })) : null] })) : null] }));
}
