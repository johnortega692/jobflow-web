import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { DashboardTablerIcon } from "../jobinfo/DashboardTablerIcon";
import { isDueSoonOrOverdue, statusBadgeDueLabel, } from "../../lib/projectListSummary";
export function ProjectStatusBadge({ summary, tableMode = false, suppressClear = false }) {
    const due = isDueSoonOrOverdue(summary);
    const dueLabel = due ? statusBadgeDueLabel(summary) ?? "Due" : null;
    const rfiCount = summary.openRfiCount ?? 0;
    const flagCount = due ? rfiCount : summary.attentionCount;
    if (!dueLabel && flagCount <= 0) {
        if (suppressClear)
            return null;
        if (tableMode)
            return _jsx("span", { className: "muted", children: "\u2014" });
        return (_jsxs("span", { className: "project-status-badge project-status-badge--clear", children: [_jsx(DashboardTablerIcon, { name: "check", size: 12 }), "Clear"] }));
    }
    return (_jsxs("span", { className: "project-status-badge-row", children: [dueLabel ? (_jsxs("span", { className: "project-status-badge project-status-badge--due", children: [_jsx(DashboardTablerIcon, { name: "clock", size: 12 }), dueLabel] })) : null, flagCount > 0 ? (_jsxs("span", { className: "project-status-badge project-status-badge--attention", children: [_jsx(DashboardTablerIcon, { name: "flag", size: 12 }), flagCount] })) : null] }));
}
