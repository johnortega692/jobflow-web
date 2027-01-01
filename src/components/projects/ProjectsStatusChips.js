import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { PROJECT_STATUS_CHIPS, } from "../../lib/projectListFilters";
export function ProjectsStatusChips({ filters, counts, total, onToggle, onClear }) {
    const allActive = filters.stages.length === 0;
    return (_jsxs("div", { className: "projects-status-chips", role: "group", "aria-label": "Filter by submittal status", children: [_jsxs("button", { type: "button", className: `projects-status-chip${allActive ? " projects-status-chip--active" : ""}`, "aria-pressed": allActive, onClick: onClear, children: ["All", _jsx("span", { className: "projects-status-chip-count", children: total })] }), PROJECT_STATUS_CHIPS.map((chip) => {
                const selected = filters.stages.includes(chip.id);
                const count = counts[chip.id] ?? 0;
                const disabled = count === 0 && !selected;
                return (_jsxs("button", { type: "button", className: `projects-status-chip${selected ? " projects-status-chip--active" : ""}`, "aria-pressed": selected, disabled: disabled, onClick: () => onToggle(chip.id), children: [_jsx("span", { className: `projects-status-dot projects-status-dot--${chip.dot}`, "aria-hidden": "true" }), chip.label, _jsx("span", { className: "projects-status-chip-count", children: count })] }, chip.id));
            })] }));
}
