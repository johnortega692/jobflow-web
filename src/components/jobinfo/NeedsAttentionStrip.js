import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { DashboardTablerIcon } from "./DashboardTablerIcon";
export function NeedsAttentionStrip({ items, onItemClick }) {
    if (!items.length)
        return null;
    return (_jsxs("section", { className: "card job-dashboard-attention", "aria-label": "Needs attention", children: [_jsxs("div", { className: "job-dashboard-attention-head", children: [_jsx(DashboardTablerIcon, { name: "flag", size: 18 }), _jsxs("h3", { className: "job-dashboard-attention-title", children: ["Needs attention \u00B7 ", items.length] })] }), _jsx("div", { className: "job-dashboard-attention-chips", children: items.map((item) => (_jsx("button", { type: "button", className: "job-dashboard-attention-chip", onClick: () => onItemClick(item), children: item.label }, item.id))) })] }));
}
