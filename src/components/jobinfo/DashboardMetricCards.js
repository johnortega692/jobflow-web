import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { DashboardTablerIcon } from "./DashboardTablerIcon";
const ICONS = {
    "job-setup": "clipboard-check",
    startup: "rocket",
    submittal: "file-check",
    "brush-outs": "palette",
};
export function DashboardMetricCards({ metrics }) {
    return (_jsx("div", { className: "job-dashboard-metrics", children: metrics.map((metric) => {
            const icon = ICONS[metric.id];
            return (_jsxs("button", { type: "button", className: "job-dashboard-metric-card", onClick: metric.onClick, children: [_jsxs("span", { className: "job-dashboard-metric-label", children: [icon ? _jsx(DashboardTablerIcon, { name: icon, size: 14 }) : null, metric.label] }), _jsxs("span", { className: "job-dashboard-metric-value", children: [_jsx("span", { className: `job-dashboard-metric-dot job-dashboard-metric-dot--${metric.status}` }), metric.value] }), _jsx("span", { className: "job-dashboard-metric-detail", children: metric.detail || "\u00a0" })] }, metric.id));
        }) }));
}
