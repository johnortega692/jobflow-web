import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
export function AhaChipList({ title, items, onChange, disabled }) {
    const [draft, setDraft] = useState("");
    function add() {
        const next = draft.trim();
        if (!next)
            return;
        onChange([...items, next]);
        setDraft("");
    }
    function onKeyDown(event) {
        if (event.key !== "Enter")
            return;
        event.preventDefault();
        add();
    }
    return (_jsxs("section", { className: "card stack aha-chip-card", children: [_jsx("h3", { children: title }), _jsx("div", { className: "paint-spec-sections-chips", role: "list", "aria-label": title, children: items.map((item, index) => (_jsxs("span", { className: "paint-spec-chip", role: "listitem", children: [_jsx("span", { className: "paint-spec-chip-label", children: item }), _jsx("button", { type: "button", className: "paint-spec-chip-remove", "aria-label": `Remove ${item}`, disabled: disabled, onClick: () => onChange(items.filter((_, itemIndex) => itemIndex !== index)), children: "\u2715" })] }, `${item}-${index}`))) }), _jsx("input", { value: draft, disabled: disabled, placeholder: "Add and press Enter", "aria-label": `Add to ${title}`, onChange: (event) => setDraft(event.target.value), onKeyDown: onKeyDown })] }));
}
