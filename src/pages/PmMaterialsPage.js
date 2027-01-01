import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLetterhead } from "../contexts/LetterheadContext";
import { listDoneProjectIds } from "../lib/projectDone";
import { buildPmMaterialsRows, filterPmMaterialsRows, formatPmFollowUp, losAngelesToday, sortPmMaterialsRows, } from "../lib/pmMaterialsBoard";
import { supabase } from "../lib/supabase";
import { normalizeProject } from "../types/database";
import { TrackingLink } from "../components/TrackingLink";
const FILTERS = [
    { id: "all", label: "All" },
    { id: "needs-action", label: "Needs action" },
    { id: "this-week", label: "This week" },
];
function openRow(navigate, row) {
    navigate(row.href);
}
function Cell({ value }) {
    const text = value.trim();
    if (!text)
        return _jsx("span", { className: "pm-materials-empty", children: "\u2014" });
    return _jsx("span", { title: text, children: text });
}
export function PmMaterialsPage() {
    const navigate = useNavigate();
    const { profile, loading: profileLoading } = useLetterhead();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [rows, setRows] = useState([]);
    const [filter, setFilter] = useState("all");
    const [sort, setSort] = useState("follow-up");
    const [dir, setDir] = useState("asc");
    const today = useMemo(() => losAngelesToday(), []);
    useEffect(() => {
        if (profileLoading)
            return;
        let cancelled = false;
        void (async () => {
            setLoading(true);
            const [{ data, error: err }, doneRes] = await Promise.all([
                supabase.from("projects").select("*").order("updated_at", { ascending: false }),
                listDoneProjectIds(),
            ]);
            if (cancelled)
                return;
            setLoading(false);
            if (err) {
                setError(err.message);
                return;
            }
            if (doneRes.error) {
                setError(doneRes.error);
                return;
            }
            const done = new Set(doneRes.ids);
            const open = (data ?? [])
                .filter((row) => !done.has(row.id))
                .map((row) => normalizeProject(row));
            setRows(buildPmMaterialsRows(open, { name: profile.name, email: profile.email }));
            setError(null);
        })();
        return () => {
            cancelled = true;
        };
    }, [profile.email, profile.name, profileLoading]);
    const counts = useMemo(() => ({
        all: rows.length,
        "needs-action": rows.filter((row) => row.needsAction).length,
        "this-week": rows.filter((row) => filterPmMaterialsRows([row], "this-week", today).length > 0).length,
    }), [rows, today]);
    const visible = useMemo(() => sortPmMaterialsRows(filterPmMaterialsRows(rows, filter, today), sort, dir), [rows, filter, today, sort, dir]);
    const pmName = profile.name.trim();
    return (_jsxs("div", { className: "page pm-materials-page", children: [_jsxs("p", { className: "breadcrumb", children: [_jsx(Link, { to: "/projects", children: "Projects" }), _jsx("span", { className: "muted", children: " / " }), _jsx("span", { children: "Materials" })] }), _jsxs("div", { children: [_jsx("h1", { children: "Materials" }), _jsxs("p", { className: "muted", children: [pmName ? `Procurement materials for ${pmName}. ` : "Procurement materials. ", "Paint special orders, wallcovering tracker lines, and FRP lines marked to order. Submittal status stays on the job."] })] }), error ? _jsx("div", { className: "banner banner-error", children: error }) : null, _jsxs("div", { className: "pm-materials-toolbar", children: [_jsx("div", { className: "projects-status-chips", role: "group", "aria-label": "Filter materials", children: FILTERS.map((chip) => (_jsxs("button", { type: "button", className: `projects-status-chip${filter === chip.id ? " projects-status-chip--active" : ""}`, "aria-pressed": filter === chip.id, onClick: () => setFilter(chip.id), children: [chip.label, _jsx("span", { className: "projects-status-chip-count", children: counts[chip.id] })] }, chip.id))) }), _jsxs("div", { className: "pm-materials-sort", children: [_jsxs("label", { children: ["Sort", _jsxs("select", { value: sort, onChange: (event) => setSort(event.target.value), children: [_jsx("option", { value: "follow-up", children: "Next follow-up" }), _jsx("option", { value: "job", children: "Job" }), _jsx("option", { value: "needs-action", children: "Needs action" })] })] }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: () => setDir((value) => (value === "asc" ? "desc" : "asc")), children: dir === "asc" ? "Ascending" : "Descending" })] })] }), loading ? (_jsx("p", { className: "muted", children: "Loading materials\u2026" })) : !pmName && !profile.email.trim() ? (_jsx("div", { className: "card empty-state", children: _jsx("p", { children: "Set your name in Settings so this list can match the PM on each job." }) })) : rows.length === 0 ? (_jsx("div", { className: "card empty-state", children: _jsx("p", { children: "No procurement materials on your open jobs." }) })) : visible.length === 0 ? (_jsx("div", { className: "card empty-state", children: _jsx("p", { children: "Nothing in this filter." }) })) : (_jsx("div", { className: "card pm-materials-card", children: _jsx("div", { className: "pm-materials-scroll", children: _jsxs("table", { className: "pm-materials-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Job" }), _jsx("th", { children: "Finish" }), _jsx("th", { children: "Product" }), _jsx("th", { children: "Lead (wks)" }), _jsx("th", { children: "Approved" }), _jsx("th", { children: "Ordered" }), _jsx("th", { children: "Shipped" }), _jsx("th", { children: "Received / Tracking" }), _jsx("th", { children: "Notes" }), _jsx("th", { children: "Status" }), _jsx("th", { children: "Follow-up" }), _jsx("th", { children: "Type" })] }) }), _jsx("tbody", { children: visible.map((row) => (_jsxs("tr", { className: "pm-materials-row", tabIndex: 0, role: "link", "aria-label": `Open ${row.finish} on ${row.jobNumber || row.jobName || "job"}`, onClick: () => openRow(navigate, row), onKeyDown: (event) => {
                                        if (event.key === "Enter" || event.key === " ") {
                                            event.preventDefault();
                                            openRow(navigate, row);
                                        }
                                    }, children: [_jsxs("td", { children: [_jsx("div", { className: "pm-materials-job-num", children: row.jobNumber || "—" }), _jsx("div", { className: "pm-materials-job-name", children: row.jobName || "Untitled job" })] }), _jsx("td", { children: row.finish }), _jsx("td", { children: _jsx(Cell, { value: row.product }) }), _jsx("td", { children: _jsx(Cell, { value: row.leadTime }) }), _jsx("td", { children: _jsx(Cell, { value: row.approvalReceived }) }), _jsx("td", { children: _jsx(Cell, { value: row.dateOrdered }) }), _jsx("td", { children: _jsx(Cell, { value: row.shipDate }) }), _jsx("td", { className: "pm-materials-tracking", children: _jsx(TrackingLink, { value: row.dateReceivedTracking }) }), _jsx("td", { className: "pm-materials-notes", children: _jsx(Cell, { value: row.notes }) }), _jsx("td", { children: _jsx("span", { className: `pm-materials-status pm-materials-status--${row.tone}`, children: row.status }) }), _jsx("td", { children: row.followUp ? formatPmFollowUp(row.followUp) : "—" }), _jsx("td", { children: row.kindLabel })] }, row.id))) })] }) }) }))] }));
}
