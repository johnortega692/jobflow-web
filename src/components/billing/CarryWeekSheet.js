import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
function formatQty(hours) {
    if (!Number.isFinite(hours))
        return "0";
    const rounded = Math.round(hours * 100) / 100;
    if (Number.isInteger(rounded))
        return String(rounded);
    return rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}
function parseActual(raw) {
    const trimmed = raw.trim();
    if (trimmed === "")
        return 0;
    const value = Number(trimmed);
    if (!Number.isFinite(value) || value < 0)
        return null;
    return value;
}
export function CarryWeekSheet({ weekLabel, nextWeekLabel, isLastWeek, rows, saving, onCancel, onApply, }) {
    const [text, setText] = useState(() => {
        const initial = {};
        for (const row of rows)
            initial[row.phaseId] = formatQty(row.planned);
        return initial;
    });
    const [dest, setDest] = useState(isLastWeek ? "park" : "next");
    const onCancelRef = useRef(onCancel);
    onCancelRef.current = onCancel;
    useEffect(() => {
        function onKey(event) {
            if (event.key === "Escape")
                onCancelRef.current();
        }
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, []);
    const parsed = rows.map((row) => {
        const actual = parseActual(text[row.phaseId] ?? "");
        const shortfall = actual === null ? 0 : Math.max(0, row.planned - actual);
        return { ...row, actual, shortfall };
    });
    const invalid = parsed.some((row) => row.actual === null);
    const totalShort = parsed.reduce((sum, row) => sum + row.shortfall, 0);
    return (_jsx("div", { className: "carry-sheet-backdrop", role: "presentation", onClick: onCancel, children: _jsxs("div", { className: "carry-sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "carry-week-title", onClick: (event) => event.stopPropagation(), children: [_jsxs("h2", { id: "carry-week-title", children: ["Week of ", weekLabel] }), _jsx("p", { className: "muted carry-sheet-sub", children: "Enter hours actually worked. Any shortfall can be carried." }), rows.length === 0 ? (_jsx("p", { className: "muted small", children: "No planned hours this week." })) : (_jsx("ul", { className: "carry-sheet-rows", children: parsed.map((row) => (_jsxs("li", { children: [_jsxs("div", { className: "carry-sheet-row", children: [_jsxs("div", { className: "carry-sheet-code", children: [_jsx("strong", { children: row.code }), row.name ? _jsx("span", { children: row.name }) : null] }), _jsxs("div", { className: "carry-sheet-planned", children: [_jsx("span", { className: "muted small", children: "Planned" }), _jsx("strong", { children: formatQty(row.planned) })] }), _jsxs("label", { className: "carry-sheet-actual", children: [_jsx("span", { className: "muted small", children: "Actual" }), _jsx("input", { type: "number", inputMode: "decimal", min: 0, step: "any", value: text[row.phaseId] ?? "", onChange: (event) => setText((current) => ({ ...current, [row.phaseId]: event.target.value })) })] })] }), row.actual !== null && row.actual < row.planned ? (_jsxs("p", { className: "carry-sheet-short", children: ["short ", formatQty(row.shortfall)] })) : null] }, row.phaseId))) })), totalShort > 0 ? (_jsxs("fieldset", { className: "carry-sheet-dest", children: [_jsxs("legend", { children: ["Carry ", formatQty(totalShort), " hrs to:"] }), _jsxs("label", { children: [_jsx("input", { type: "radio", name: "carry-dest", checked: dest === "next", disabled: isLastWeek, onChange: () => setDest("next") }), "Next week", nextWeekLabel ? ` (${nextWeekLabel})` : ""] }), _jsxs("label", { children: [_jsx("input", { type: "radio", name: "carry-dest", checked: dest === "spread", onChange: () => setDest("spread") }), "Remaining weeks"] }), _jsxs("label", { children: [_jsx("input", { type: "radio", name: "carry-dest", checked: dest === "park", onChange: () => setDest("park") }), "Park in tray"] })] })) : null, _jsxs("div", { className: "carry-sheet-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onCancel, disabled: saving, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-primary", disabled: saving || invalid || rows.length === 0 || (dest === "next" && isLastWeek), onClick: () => {
                                if (invalid)
                                    return;
                                onApply(parsed.map((row) => ({ phaseId: row.phaseId, actual: row.actual ?? 0 })), dest);
                            }, children: totalShort > 0 ? "Apply & carry" : "Apply" })] })] }) }));
}
