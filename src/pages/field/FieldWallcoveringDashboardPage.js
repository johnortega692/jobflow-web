import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { DateInput } from "../../components/DateInput";
import { saveWcInstallDate } from "../../lib/fieldTrackerProject";
import { wcDotClass, wcPillClass, wcStatusLabel } from "../../lib/fieldTrackerStatus";
import { FieldEmptyPanel, FieldLoadingPanel, FieldStatusPill, FieldToolbar, useDebouncedValue, useFieldDashboard, } from "./FieldDashboardLayout";
const STATUS_OPTIONS = [
    { value: "Not Started", label: "Not Started" },
    { value: "Submittal Ordered", label: "Submittal Ordered" },
    { value: "Submitted for Approval", label: "Sent for Approval" },
    { value: "Needs Revision", label: "Needs Revision" },
    { value: "Approved", label: "Approved" },
    { value: "Material Ordered", label: "Material Ordered" },
    { value: "Delivered", label: "Delivered" },
];
function InstallDateCell({ row, onSaved, }) {
    const { toast } = useFieldDashboard();
    const [value, setValue] = useState(row.installDate);
    const [busy, setBusy] = useState(false);
    async function save() {
        setBusy(true);
        const err = await saveWcInstallDate(row.projectId, row.lineId, value);
        setBusy(false);
        if (err) {
            toast(err);
            return;
        }
        toast(`Install date updated for ${row.label || row.wallcoveringName}`);
        onSaved();
    }
    return (_jsxs("div", { className: "date-container", children: [_jsx(DateInput, { value: value, onChange: setValue, className: "date-input" }), _jsx("button", { type: "button", className: "update-btn", disabled: busy, onClick: () => void save(), children: busy ? "…" : "✓" })] }));
}
export function FieldWallcoveringDashboardPage() {
    const { wcRows, loading, reload, mobileView } = useFieldDashboard();
    const [search, setSearch] = useState("");
    const [pm, setPm] = useState("");
    const [status, setStatus] = useState("");
    const [expanded, setExpanded] = useState({});
    const [allExpanded, setAllExpanded] = useState(false);
    const [lightbox, setLightbox] = useState(null);
    const debouncedSearch = useDebouncedValue(search);
    const pmOptions = useMemo(() => [...new Set(wcRows.map((r) => r.pm).filter(Boolean))].sort(), [wcRows]);
    const filtered = useMemo(() => {
        const q = debouncedSearch.toLowerCase().trim();
        return wcRows.filter((row) => {
            const text = [row.jobNumber, row.jobName, row.gcName, row.wallcoveringName, row.label]
                .join(" ")
                .toLowerCase();
            if (q && !text.includes(q))
                return false;
            if (pm && row.pm !== pm)
                return false;
            if (status && row.status !== status)
                return false;
            return true;
        });
    }, [wcRows, debouncedSearch, pm, status]);
    const groups = useMemo(() => {
        const map = new Map();
        for (const row of filtered) {
            const key = row.jobNumber;
            if (!map.has(key)) {
                map.set(key, {
                    jobNumber: row.jobNumber,
                    jobName: row.jobName,
                    gcName: row.gcName,
                    pm: row.pm,
                    projectId: row.projectId,
                    items: [],
                });
            }
            map.get(key).items.push(row);
        }
        return [...map.values()].sort((a, b) => a.jobNumber.localeCompare(b.jobNumber));
    }, [filtered]);
    function toggleGroup(jobNumber) {
        setExpanded((prev) => ({ ...prev, [jobNumber]: !prev[jobNumber] }));
    }
    function toggleExpandAll() {
        const next = !allExpanded;
        setAllExpanded(next);
        const patch = {};
        groups.forEach((g) => {
            patch[g.jobNumber] = next;
        });
        setExpanded(patch);
    }
    function statusCounts(items) {
        const counts = {};
        for (const item of items) {
            counts[item.status] = (counts[item.status] ?? 0) + 1;
        }
        return counts;
    }
    if (loading)
        return _jsx(FieldLoadingPanel, { message: "Loading wallcovering data\u2026" });
    return (_jsxs(_Fragment, { children: [_jsx(FieldToolbar, { search: search, onSearchChange: setSearch, pm: pm, onPmChange: setPm, status: status, onStatusChange: setStatus, pmOptions: pmOptions, statusOptions: STATUS_OPTIONS, searchPlaceholder: "Search jobs, GC, material\u2026" }), _jsx("div", { className: "warning-banner", children: "\u26A0\uFE0F = Items need extra materials to complete installation (Panels flag)." }), groups.length === 0 ? (_jsx(FieldEmptyPanel, {})) : (_jsxs("div", { className: "table-view", children: [_jsxs("div", { className: "groups-toolbar", children: [_jsx("button", { type: "button", className: "expand-all-btn", onClick: toggleExpandAll, children: allExpanded ? "Collapse All" : "Expand All" }), _jsxs("span", { className: "groups-count", children: [groups.length, " jobs \u00B7 ", filtered.length, " items"] })] }), groups.map((group) => {
                        const open = expanded[group.jobNumber] ?? false;
                        const counts = statusCounts(group.items);
                        const allDelivered = group.items.length > 0 && group.items.every((i) => i.status === "Delivered");
                        return (_jsxs("div", { className: "job-group", children: [_jsxs("div", { className: `group-header${open ? " open" : ""}`, onClick: () => toggleGroup(group.jobNumber), onKeyDown: (e) => e.key === "Enter" && toggleGroup(group.jobNumber), role: "button", tabIndex: 0, children: [_jsx("div", { className: `gh-chevron${open ? " open" : ""}`, children: "\u25B6" }), _jsx("span", { className: "gh-job-num", children: group.jobNumber }), _jsxs("div", { children: [_jsx("div", { className: "gh-name", children: group.jobName }), _jsx("div", { className: "gh-gc", children: group.gcName })] }), _jsx("div", { className: "gh-dots", children: group.items.map((item) => (_jsx("span", { className: `dot ${wcDotClass(item.status)}`, title: `${item.label}: ${wcStatusLabel(item.status)}` }, item.lineId))) }), _jsx("div", { className: "gh-chips", children: allDelivered ? (_jsx(FieldStatusPill, { label: "\u2713 All delivered", className: "pill-delivered" })) : (Object.entries(counts).map(([s, c]) => (_jsx(FieldStatusPill, { label: `${c} ${wcStatusLabel(s)}`, className: wcPillClass(s) }, s)))) }), _jsxs("span", { className: "gh-count", children: [group.items.length, " item", group.items.length === 1 ? "" : "s"] }), _jsx("span", { className: "gh-pm", children: group.pm })] }), open && (_jsx("div", { className: "group-detail open", children: mobileView ? (_jsx("div", { className: "field-mobile-list field-mobile-list--nested", children: group.items.map((item) => (_jsxs("article", { className: "field-mobile-card field-mobile-card--item", children: [_jsxs("div", { className: "field-mobile-card-head", children: [_jsxs("div", { children: [_jsx("div", { className: "field-mobile-title", children: item.label || "—" }), _jsxs("div", { className: "field-mobile-sub", children: [item.wallcoveringName, item.panels && " ⚠️"] })] }), _jsx(FieldStatusPill, { label: wcStatusLabel(item.status), className: wcPillClass(item.status) })] }), _jsx("div", { className: "field-mobile-actions", children: _jsx(InstallDateCell, { row: item, onSaved: () => void reload() }) }), item.imageUrl ? (_jsx("img", { className: "img-thumb field-mobile-thumb", src: item.imageUrl, alt: item.label, onClick: () => setLightbox({
                                                        url: item.imageUrl,
                                                        cap: `${item.label} – ${item.wallcoveringName}`,
                                                    }) })) : null] }, item.lineId))) })) : (_jsxs("table", { className: "inner-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Label" }), _jsx("th", { children: "Wallcovering" }), _jsx("th", { children: "Status" }), _jsx("th", { children: "Revision notes" }), _jsx("th", { children: "Install Date" }), _jsx("th", { children: "Image" })] }) }), _jsx("tbody", { children: group.items.map((item) => (_jsxs("tr", { children: [_jsx("td", { children: item.label }), _jsxs("td", { children: [item.wallcoveringName, item.panels && " ⚠️"] }), _jsx("td", { children: _jsx(FieldStatusPill, { label: wcStatusLabel(item.status), className: wcPillClass(item.status) }) }), _jsx("td", { className: "field-revision-notes-cell", children: item.revisionNotes || "—" }), _jsx("td", { children: _jsx(InstallDateCell, { row: item, onSaved: () => void reload() }) }), _jsx("td", { children: item.imageUrl ? (_jsx("img", { className: "img-thumb", src: item.imageUrl, alt: item.label, onClick: () => setLightbox({
                                                                    url: item.imageUrl,
                                                                    cap: `${item.label} – ${item.wallcoveringName}`,
                                                                }) })) : (_jsx("span", { className: "muted small", children: "\u2014" })) })] }, item.lineId))) })] })) }))] }, group.jobNumber));
                    })] })), _jsx("div", { className: `field-lightbox${lightbox ? " open" : ""}`, onClick: () => setLightbox(null), onKeyDown: (e) => e.key === "Escape" && setLightbox(null), role: "presentation", children: lightbox && (_jsxs(_Fragment, { children: [_jsx("img", { src: lightbox.url, alt: lightbox.cap, onClick: (e) => e.stopPropagation() }), _jsx("div", { className: "field-lightbox-cap", children: lightbox.cap })] })) })] }));
}
