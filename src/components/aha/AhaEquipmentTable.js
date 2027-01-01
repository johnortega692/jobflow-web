import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useLayoutEffect, useRef, useState } from "react";
function GrowTextarea({ value, label, disabled, onChange, }) {
    const ref = useRef(null);
    useLayoutEffect(() => {
        const node = ref.current;
        if (!node)
            return;
        node.style.height = "auto";
        node.style.height = `${node.scrollHeight}px`;
    }, [value]);
    return (_jsx("textarea", { ref: ref, rows: 1, className: "aha-cell-input", value: value, disabled: disabled, "aria-label": label, onChange: (event) => onChange(event.target.value) }));
}
function moveItem(items, from, to) {
    const next = [...items];
    const [moved] = next.splice(from, 1);
    if (!moved)
        return items;
    next.splice(to, 0, moved);
    return next;
}
export function AhaEquipmentTable({ rows, disabled, onChange }) {
    const [dragFrom, setDragFrom] = useState(null);
    const [dragOver, setDragOver] = useState(null);
    function patch(id, partial) {
        onChange(rows.map((row) => (row.id === id ? { ...row, ...partial } : row)));
    }
    function clearDrag() {
        setDragFrom(null);
        setDragOver(null);
    }
    return (_jsxs("section", { className: "card stack aha-table-card", children: [_jsx("h3", { children: "Equipment, training, and inspection" }), _jsx("div", { className: "aha-table-scroll", children: _jsxs("table", { className: "aha-grid-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "aha-col-handle", "aria-hidden": "true" }), _jsx("th", { children: "Equipment" }), _jsx("th", { children: "Training requirements" }), _jsx("th", { children: "Inspection requirements" }), _jsx("th", { className: "aha-col-action", "aria-label": "Actions" })] }) }), _jsx("tbody", { children: rows.map((row, index) => (_jsxs("tr", { className: `${dragFrom === index ? "aha-row--dragging" : ""}${dragOver === index ? " aha-row--dragover" : ""}`, onDragOver: (event) => {
                                    event.preventDefault();
                                    setDragOver(index);
                                }, onDragLeave: () => setDragOver((current) => (current === index ? null : current)), onDrop: () => {
                                    if (dragFrom !== null && dragFrom !== index)
                                        onChange(moveItem(rows, dragFrom, index));
                                    clearDrag();
                                }, children: [_jsx("td", { children: _jsx("button", { type: "button", className: "paint-row-handle", draggable: !disabled, "aria-label": `Reorder equipment row ${index + 1}`, title: "Drag to reorder", onDragStart: (event) => {
                                                event.dataTransfer.effectAllowed = "move";
                                                event.dataTransfer.setData("text/plain", String(index));
                                                setDragFrom(index);
                                            }, onDragEnd: clearDrag, children: "\u283F" }) }), _jsx("td", { children: _jsx(GrowTextarea, { value: row.equipment, label: `Equipment ${index + 1}`, disabled: disabled, onChange: (equipment) => patch(row.id, { equipment }) }) }), _jsx("td", { children: _jsx(GrowTextarea, { value: row.training, label: `Training ${index + 1}`, disabled: disabled, onChange: (training) => patch(row.id, { training }) }) }), _jsx("td", { children: _jsx(GrowTextarea, { value: row.inspection, label: `Inspection ${index + 1}`, disabled: disabled, onChange: (inspection) => patch(row.id, { inspection }) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "aha-row-delete", "aria-label": `Remove equipment row ${index + 1}`, disabled: disabled, onClick: () => onChange(rows.filter((item) => item.id !== row.id)), children: "\u00D7" }) })] }, row.id))) })] }) }), _jsx("div", { className: "aha-step-actions", children: _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: disabled, onClick: () => onChange([...rows, { id: crypto.randomUUID(), equipment: "", training: "", inspection: "" }]), children: "+ Add equipment" }) })] }));
}
