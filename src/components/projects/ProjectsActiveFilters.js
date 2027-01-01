import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { projectsListActiveFilterPills, } from "../../lib/projectListFilters";
export function ProjectsActiveFilters({ filters, onRemove, onClear }) {
    const pills = projectsListActiveFilterPills(filters);
    if (!pills.length)
        return null;
    return (_jsxs("div", { className: "projects-active-filters", children: [pills.map((pill) => (_jsxs("button", { type: "button", className: "projects-filter-pill", "aria-label": `Remove ${pill.label}`, onClick: () => onRemove(pill.key), children: [pill.label, _jsx("span", { className: "projects-filter-pill-x", "aria-hidden": "true", children: "\u00D7" })] }, pill.key))), _jsx("button", { type: "button", className: "projects-filters-clear", onClick: onClear, children: "Clear all" })] }));
}
