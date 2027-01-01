import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { activityActionLabel, loadProjectActivity, } from "../../lib/projectActivity";
import { formatDateTime } from "../../lib/strings";
function ActivityFeed({ rows, compact }) {
    if (!rows.length) {
        return _jsx("p", { className: "muted small", children: "No edits logged yet for this project." });
    }
    if (compact) {
        return (_jsx("ul", { className: "job-activity-list job-activity-list--compact", children: rows.map((row) => {
                const source = activityActionLabel(row.action);
                const summary = row.summary.trim();
                const action = summary && summary !== source ? summary : "Updated";
                return (_jsxs("li", { className: "job-activity-item job-activity-item--compact", children: [_jsxs("span", { className: "job-activity-compact-main", children: [source, " \u00B7 ", action] }), _jsx("span", { className: "job-activity-compact-time muted small", children: formatDateTime(row.created_at) })] }, row.id));
            }) }));
    }
    return (_jsx("ul", { className: "job-activity-list", children: rows.map((row) => (_jsxs("li", { className: "job-activity-item", children: [_jsxs("div", { className: "job-activity-item-main", children: [_jsx("span", { className: "job-activity-action", children: activityActionLabel(row.action) }), row.summary && row.summary !== activityActionLabel(row.action) && (_jsx("span", { className: "job-activity-summary", children: row.summary }))] }), _jsxs("div", { className: "job-activity-meta muted small", children: [row.user_name.trim() || "Unknown user", " \u00B7 ", formatDateTime(row.created_at)] })] }, row.id))) }));
}
export function ProjectActivityPanel({ project, refreshKey = 0, limit, embedded = false }) {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [viewAllOpen, setViewAllOpen] = useState(false);
    const reload = useCallback(async () => {
        setLoading(true);
        setError(null);
        const fetchLimit = embedded ? 40 : limit ? Math.max(limit, 12) : 12;
        const result = await loadProjectActivity(project.id, fetchLimit);
        setLoading(false);
        if (result.error) {
            setError(result.error);
            setRows([]);
            return;
        }
        setRows(result.rows);
    }, [project.id, limit, embedded]);
    useEffect(() => {
        void reload();
    }, [reload, refreshKey]);
    const visibleRows = !embedded && limit ? rows.slice(0, limit) : rows;
    const hasMore = !embedded && limit ? rows.length > limit : false;
    if (embedded) {
        return (_jsxs("div", { className: "job-activity-embedded", children: [error && _jsx("div", { className: "banner banner-error", children: error }), loading ? _jsx("p", { className: "muted small", children: "Loading activity\u2026" }) : _jsx(ActivityFeed, { rows: rows })] }));
    }
    return (_jsxs(_Fragment, { children: [_jsxs("section", { className: "card stack job-activity-panel", children: [_jsxs("div", { className: "job-activity-header", children: [_jsx("h3", { className: "job-dashboard-section-title", children: "Recent activity" }), hasMore && (_jsx("button", { type: "button", className: "link-btn small", onClick: () => setViewAllOpen(true), children: "View all" }))] }), error && _jsx("div", { className: "banner banner-error", children: error }), loading ? (_jsx("p", { className: "muted small", children: "Loading activity\u2026" })) : (_jsx(ActivityFeed, { rows: visibleRows, compact: Boolean(limit) }))] }), viewAllOpen && (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: () => setViewAllOpen(false), children: _jsxs("div", { className: "modal card stack job-activity-modal", role: "dialog", "aria-labelledby": "job-activity-all-title", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsx("h2", { id: "job-activity-all-title", className: "job-dashboard-section-title", children: "Project activity" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: () => setViewAllOpen(false), children: "Close" })] }), loading ? (_jsx("p", { className: "muted small", children: "Loading activity\u2026" })) : (_jsx(ActivityFeed, { rows: rows }))] }) }))] }));
}
