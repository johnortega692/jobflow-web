import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from "react";
import { SUBMITTAL_ISSUE_STATUSES } from "../../types/tradeDocuments";
function LockIcon() {
    return (_jsx("svg", { viewBox: "0 0 16 16", width: "12", height: "12", "aria-hidden": "true", children: _jsx("path", { fill: "currentColor", d: "M5 7V5a3 3 0 0 1 6 0v2h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h1zm2 0h2V5a1 1 0 0 0-2 0v2z" }) }));
}
function ChevronIcon() {
    return (_jsx("svg", { viewBox: "0 0 10 6", width: "10", height: "6", "aria-hidden": "true", className: "submittal-status-chevron", children: _jsx("path", { fill: "currentColor", d: "M1 1l4 4 4-4" }) }));
}
export function SubmittalIssueStatusPill({ value, showLock = false, onChange }) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const listId = useId();
    const current = SUBMITTAL_ISSUE_STATUSES.find((s) => s.id === value);
    useEffect(() => {
        if (!open)
            return;
        function onDocClick(e) {
            if (!rootRef.current?.contains(e.target))
                setOpen(false);
        }
        function onKey(e) {
            if (e.key === "Escape")
                setOpen(false);
        }
        document.addEventListener("mousedown", onDocClick);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onDocClick);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);
    function pick(next) {
        onChange(next);
        setOpen(false);
    }
    return (_jsxs("div", { ref: rootRef, className: `submittal-status-pill submittal-status-pill--${value}${open ? " submittal-status-pill--open" : ""}`, children: [_jsxs("button", { type: "button", className: "submittal-status-badge", "aria-label": "Issue status", "aria-haspopup": "listbox", "aria-expanded": open, "aria-controls": listId, onClick: () => setOpen((was) => !was), children: [showLock && (_jsx("span", { className: "submittal-status-lock", children: _jsx(LockIcon, {}) })), _jsx("span", { className: "submittal-status-label", children: current?.label ?? value }), _jsx(ChevronIcon, {})] }), open && (_jsx("ul", { id: listId, className: "submittal-status-menu", role: "listbox", "aria-label": "Issue status", children: SUBMITTAL_ISSUE_STATUSES.map((s) => (_jsx("li", { role: "none", children: _jsx("button", { type: "button", role: "option", "aria-selected": s.id === value, className: `submittal-status-menu-item submittal-status-menu-item--${s.id}${s.id === value ? " submittal-status-menu-item--selected" : ""}`, onClick: () => pick(s.id), children: s.label }) }, s.id))) }))] }));
}
