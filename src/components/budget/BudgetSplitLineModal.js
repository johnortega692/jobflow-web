import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { bucketLabel, parseMoney } from "../../lib/budgetMakerCore";
function parseHours(text) {
    const t = text.trim().replace(/,/g, "");
    if (!t)
        return 0;
    const n = parseFloat(t);
    return Number.isNaN(n) ? 0 : n;
}
export function BudgetSplitLineModal({ line, buckets, library, onClose, onSplit }) {
    const origAmount = line.Amount ?? 0;
    const origHours = line["Man Hours"] ?? 0;
    const [rows, setRows] = useState([]);
    const [error, setError] = useState(null);
    useEffect(() => {
        const startCount = buckets.length >= 2 ? 2 : 1;
        const initial = Array.from({ length: startCount }, (_, i) => ({
            bucketIdx: i,
            amount: "",
            hours: "",
        }));
        setRows(splitEvenly(initial, origAmount, origHours));
        // Initialize split rows once when dialog opens for this line.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [line.id]);
    function splitEvenly(current, amount, hours) {
        const n = current.length || 1;
        const amtEach = amount / n;
        const hrsEach = hours / n;
        return current.map((_, i) => ({
            bucketIdx: i < buckets.length ? i : 0,
            amount: amtEach ? amtEach.toFixed(2) : "",
            hours: hrsEach ? hrsEach.toFixed(1) : "",
        }));
    }
    function updateRow(index, patch) {
        setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    }
    function addRow() {
        setRows((prev) => [...prev, { bucketIdx: 0, amount: "", hours: "" }]);
    }
    function removeRow(index) {
        if (rows.length <= 1)
            return;
        setRows((prev) => prev.filter((_, i) => i !== index));
    }
    const amountUsed = rows.reduce((s, r) => s + (parseMoney(r.amount) ?? 0), 0);
    const hoursUsed = rows.reduce((s, r) => s + parseHours(r.hours), 0);
    const amountLeft = origAmount - amountUsed;
    const hoursLeft = origHours - hoursUsed;
    function submit() {
        const splits = [];
        let totalAmt = 0;
        let totalHrs = 0;
        for (const row of rows) {
            const amount = parseMoney(row.amount) ?? 0;
            const hours = parseHours(row.hours);
            if (amount === 0 && hours === 0) {
                setError("Each row needs an amount or hours.");
                return;
            }
            splits.push({ bucket_idx: row.bucketIdx, amount, hours });
            totalAmt += amount;
            totalHrs += hours;
        }
        if (Math.abs(totalAmt - origAmount) > 0.02) {
            setError(`Amounts must total $${origAmount.toFixed(2)} (currently $${totalAmt.toFixed(2)}).`);
            return;
        }
        if (origHours > 0 && Math.abs(totalHrs - origHours) > 0.05) {
            setError(`Hours must total ${origHours.toFixed(1)} (currently ${totalHrs.toFixed(1)}).`);
            return;
        }
        onSplit(splits);
        onClose();
    }
    return (_jsx("div", { className: "modal-backdrop", onClick: onClose, children: _jsxs("div", { className: "modal card stack budget-modal", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "row-between", children: [_jsx("h2", { children: "Split line to buckets" }), _jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "\u2715" })] }), _jsxs("div", { className: "card stack budget-split-line-info", children: [_jsx("strong", { children: line.Description }), _jsxs("span", { className: "muted small", children: ["Code ", line["PDF Code"], " \u00B7 ", line.Category, " \u00B7 Amount $", origAmount.toLocaleString(undefined, { minimumFractionDigits: 2 }), origHours ? ` · Hours ${origHours.toFixed(1)}` : ""] })] }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: "row-gap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: addRow, children: "+ Add bucket" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setRows((prev) => splitEvenly(prev, origAmount, origHours)), children: "Split evenly" })] }), _jsx("div", { className: "stack budget-split-rows", children: rows.map((row, i) => (_jsxs("div", { className: "row-gap wrap budget-split-row", children: [_jsxs("label", { className: "budget-inline-label", children: ["Bucket", _jsx("select", { value: String(row.bucketIdx), onChange: (e) => updateRow(i, { bucketIdx: parseInt(e.target.value, 10) }), children: buckets.map((b, bi) => (_jsx("option", { value: String(bi), children: bucketLabel(b, bi, library) }, bi))) })] }), _jsxs("label", { children: ["Amount", _jsx("input", { value: row.amount, onChange: (e) => updateRow(i, { amount: e.target.value }), inputMode: "decimal" })] }), _jsxs("label", { children: ["Hours", _jsx("input", { value: row.hours, onChange: (e) => updateRow(i, { hours: e.target.value }), inputMode: "decimal" })] }), rows.length > 1 && (_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => removeRow(i), children: "\u00D7" }))] }, i))) }), _jsxs("p", { className: "muted small", children: ["Remaining amount: $", amountLeft.toFixed(2), origHours > 0 ? ` · hours: ${hoursLeft.toFixed(1)}` : ""] }), _jsxs("div", { className: "row-between", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: submit, children: "Split" })] })] }) }));
}
