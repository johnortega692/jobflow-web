import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useRef } from "react";
import { importCostClassesFile } from "../../lib/budgetLibrary";
import { emptyCostClassRecord } from "../../types/budgetMaker";
function patchClass(classes, index, patch) {
    return classes.map((row, i) => (i === index ? { ...row, ...patch } : row));
}
export function BudgetCostClassesPanel({ classes, onClassesChange, onError }) {
    const classesRef = useRef(null);
    async function onClassesFile(file) {
        if (!file)
            return;
        try {
            onClassesChange(await importCostClassesFile(file));
            onError(null);
        }
        catch (e) {
            onError(e instanceof Error ? e.message : "Import failed");
        }
    }
    return (_jsxs("div", { className: "stack budget-settings-panel", children: [_jsxs("p", { className: "muted small", children: ["Add or edit cost classes (GL account, class number, description). Class ", _jsx("strong", { children: "4" }), " is owned equipment; ", _jsx("strong", { children: "5" }), " is rented equipment."] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => classesRef.current?.click(), children: "Import cost classes CSV\u2026" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => onClassesChange([...classes, emptyCostClassRecord()]), children: "Add row" }), _jsxs("span", { className: "muted small", children: [classes.length, " class(es)"] }), _jsx("input", { ref: classesRef, type: "file", hidden: true, accept: ".csv,.xlsx,.xls", onChange: (e) => void onClassesFile(e.target.files?.[0] ?? null) })] }), _jsx("div", { className: "paint-settings-table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "paint-settings-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "GL" }), _jsx("th", { children: "Class" }), _jsx("th", { children: "Description" }), _jsx("th", {})] }) }), _jsx("tbody", { children: classes.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 4, className: "muted small", children: "No cost classes yet \u2014 import a file or add a row." }) })) : (classes.map((c, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: c.gl_acct, onChange: (e) => onClassesChange(patchClass(classes, i, { gl_acct: e.target.value })) }) }), _jsx("td", { children: _jsx("input", { value: c.cost_class, onChange: (e) => onClassesChange(patchClass(classes, i, { cost_class: e.target.value })) }) }), _jsx("td", { children: _jsx("input", { value: c.description, onChange: (e) => onClassesChange(patchClass(classes, i, { description: e.target.value })) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => onClassesChange(classes.filter((_, j) => j !== i)), children: "Remove" }) })] }, `${c.cost_class}-${i}`)))) })] }) })] }));
}
