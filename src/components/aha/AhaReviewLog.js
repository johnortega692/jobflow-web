import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
function todayIso() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}
function formatReviewDate(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
    if (!match)
        return iso.trim();
    return `${match[2]}/${match[3]}/${match[1]}`;
}
export function AhaReviewLog({ entries, profileName, disabled, onChange }) {
    const [openId, setOpenId] = useState(null);
    function patch(id, partial) {
        onChange(entries.map((entry) => (entry.id === id ? { ...entry, ...partial } : entry)));
    }
    function add() {
        const entry = {
            id: crypto.randomUUID(),
            name: profileName,
            date: todayIso(),
            note: "",
        };
        onChange([entry, ...entries]);
        setOpenId(entry.id);
    }
    const reviewLabel = entries.length === 0 ? "Reviews: none yet" : entries.length === 1 ? "1 review" : `${entries.length} reviews`;
    return (_jsxs("div", { className: "aha-reviews", children: [_jsxs("div", { className: "aha-review-row", children: [_jsx("span", { children: reviewLabel }), _jsx("button", { type: "button", className: "aha-text-link", disabled: disabled, onClick: add, children: "+ Add review" })] }), _jsx("ul", { className: "aha-review-list", children: entries.map((entry) => (_jsxs("li", { className: "aha-review-item", children: [openId === entry.id ? (_jsxs("div", { className: "aha-review-edit", children: [_jsx("input", { autoFocus: true, value: entry.name, disabled: disabled, "aria-label": "Reviewer name", onChange: (event) => patch(entry.id, { name: event.target.value }) }), _jsx("input", { type: "date", value: entry.date, disabled: disabled, "aria-label": "Review date", onChange: (event) => patch(entry.id, { date: event.target.value }) }), _jsx("input", { value: entry.note, disabled: disabled, "aria-label": "Review note", placeholder: "Note", onChange: (event) => patch(entry.id, { note: event.target.value }) })] })) : (_jsxs("button", { type: "button", className: "aha-review-line", disabled: disabled, onClick: () => setOpenId(entry.id), children: [_jsx("span", { children: entry.name.trim() || "—" }), _jsx("span", { className: "muted", children: " \u00B7 " }), _jsx("span", { children: formatReviewDate(entry.date) || "—" }), _jsx("span", { className: "muted", children: " \u00B7 " }), _jsx("span", { children: entry.note.trim() || "—" })] })), _jsx("button", { type: "button", className: "aha-row-delete", "aria-label": "Remove review", disabled: disabled, onClick: () => {
                                onChange(entries.filter((item) => item.id !== entry.id));
                                if (openId === entry.id)
                                    setOpenId(null);
                            }, children: "\u00D7" })] }, entry.id))) })] }));
}
