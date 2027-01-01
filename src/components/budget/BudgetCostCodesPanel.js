import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useRef } from "react";
import { importCostCodesFile, importPainterWorkbook } from "../../lib/budgetLibrary";
import { CODE_TYPES, emptyCostCodeRecord, emptyEquipmentCostCodeRecord, emptyEquipmentRentCostCodeRecord, } from "../../types/budgetMaker";
function patchCode(codes, index, patch) {
    return codes.map((row, i) => (i === index ? { ...row, ...patch } : row));
}
export function BudgetCostCodesPanel({ codes, onCodesChange, onClassesChange, onError }) {
    const painterRef = useRef(null);
    const codesRef = useRef(null);
    async function onPainterFile(file) {
        if (!file)
            return;
        try {
            const { cost_codes, cost_classes } = await importPainterWorkbook(file);
            onCodesChange(cost_codes);
            onClassesChange(cost_classes);
            onError(null);
        }
        catch (e) {
            onError(e instanceof Error ? e.message : "Import failed");
        }
    }
    async function onCodesFile(file) {
        if (!file)
            return;
        try {
            onCodesChange(await importCostCodesFile(file));
            onError(null);
        }
        catch (e) {
            onError(e instanceof Error ? e.message : "Import failed");
        }
    }
    return (_jsxs("div", { className: "stack budget-settings-panel", children: [_jsxs("p", { className: "muted small", children: ["Add or edit cost codes here. The same code number can appear twice with different classes \u2014 e.g.", " ", _jsx("strong", { children: "997" }), " class ", _jsx("strong", { children: "4" }), " (owned) and ", _jsx("strong", { children: "997" }), " class ", _jsx("strong", { children: "5" }), " ", "(rent). Use ", _jsx("strong", { children: "4 OR 5" }), " in Class when one row should allow either at bucket setup."] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => painterRef.current?.click(), children: "Import Painter workbook\u2026" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => codesRef.current?.click(), children: "Import cost codes CSV\u2026" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => onCodesChange([...codes, emptyCostCodeRecord()]), children: "Add row" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => onCodesChange([...codes, emptyEquipmentCostCodeRecord()]), children: "Add 997 owned" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => onCodesChange([...codes, emptyEquipmentRentCostCodeRecord()]), children: "Add 997 rent" }), _jsxs("span", { className: "muted small", children: [codes.length, " code(s)"] }), _jsx("input", { ref: painterRef, type: "file", hidden: true, accept: ".xlsx,.xls,.xlsm", onChange: (e) => void onPainterFile(e.target.files?.[0] ?? null) }), _jsx("input", { ref: codesRef, type: "file", hidden: true, accept: ".csv,.xlsx,.xls", onChange: (e) => void onCodesFile(e.target.files?.[0] ?? null) })] }), _jsx("div", { className: "paint-settings-table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "paint-settings-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "GL" }), _jsx("th", { children: "Code" }), _jsx("th", { children: "Description" }), _jsx("th", { children: "Type" }), _jsx("th", { children: "Class" }), _jsx("th", {})] }) }), _jsx("tbody", { children: codes.length === 0 ? (_jsx("tr", { children: _jsx("td", { colSpan: 6, className: "muted small", children: "No cost codes yet \u2014 import a file or add a row." }) })) : (codes.map((c, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: c.gl_account, onChange: (e) => onCodesChange(patchCode(codes, i, { gl_account: e.target.value })) }) }), _jsx("td", { children: _jsx("input", { value: c.cost_code, onChange: (e) => onCodesChange(patchCode(codes, i, { cost_code: e.target.value })) }) }), _jsx("td", { children: _jsx("input", { value: c.description, onChange: (e) => onCodesChange(patchCode(codes, i, { description: e.target.value })) }) }), _jsx("td", { children: _jsx("select", { value: c.type, onChange: (e) => onCodesChange(patchCode(codes, i, { type: e.target.value })), children: CODE_TYPES.map((type) => (_jsx("option", { value: type, children: type }, type))) }) }), _jsx("td", { children: _jsx("input", { value: c.cost_class, placeholder: "1 or 4 OR 5", onChange: (e) => onCodesChange(patchCode(codes, i, { cost_class: e.target.value })) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => onCodesChange(codes.filter((_, j) => j !== i)), children: "Remove" }) })] }, `${c.cost_code}-${c.cost_class}-${i}`)))) })] }) })] }));
}
