import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState, } from "react";
import { Link, useNavigate } from "react-router-dom";
import { listAllProjectNotes, localIsoDate, subscribeProjectNotesChanged, } from "../../lib/projectNotes";
import { clampDockWidth, loadNotesDockState, modeForWidth, NOTES_DOCK_MIN_WIDTH, NOTES_DOCK_RESIZE_MAX, saveNotesDockState, widthForMode, } from "../../lib/notesDockState";
import { compareRows, datePill, jobLabel, noteLabel, SnoozeControl, useFollowUpActions } from "./ProjectsFollowUpsCard";
import { QuickNoteModal } from "./QuickNoteModal";
import "./ProjectsNotesDock.css";
const NARROW_QUERY = "(max-width: 899px)";
const LATEST_LIMIT = 30;
const FILTERS = [
    { id: "all", label: "All" },
    { id: "overdue", label: "Overdue" },
    { id: "today", label: "Today" },
    { id: "flagged", label: "Flagged" },
];
const GROUPS = [
    { id: "overdue", label: "Overdue" },
    { id: "today", label: "Today" },
    { id: "later", label: "Later" },
    { id: "flagged", label: "Flagged" },
];
function bucketFor(row, today) {
    if (!row.followUpDate)
        return row.type === "flag" ? "flagged" : "later";
    if (row.followUpDate < today)
        return "overdue";
    if (row.followUpDate === today)
        return "today";
    return "later";
}
function matchesFilter(row, filter, today) {
    if (filter === "all")
        return true;
    if (filter === "flagged")
        return row.type === "flag";
    return bucketFor(row, today) === filter;
}
function firstLine(body) {
    return body.trim().split(/\r?\n/, 1)[0]?.trim() ?? "";
}
function relativeTime(iso) {
    const then = new Date(iso);
    const ms = Date.now() - then.getTime();
    if (Number.isNaN(ms))
        return "";
    const minutes = Math.floor(ms / 60_000);
    if (minutes < 1)
        return "just now";
    if (minutes < 60)
        return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24)
        return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7)
        return `${days}d ago`;
    return then.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
function isTypingTarget(target) {
    if (!(target instanceof HTMLElement))
        return false;
    if (target.isContentEditable)
        return true;
    return target.closest("input, textarea, select") !== null;
}
function useNarrow() {
    const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);
    useEffect(() => {
        const query = window.matchMedia(NARROW_QUERY);
        const sync = () => setNarrow(query.matches);
        sync();
        query.addEventListener("change", sync);
        return () => query.removeEventListener("change", sync);
    }, []);
    return narrow;
}
export function ProjectsNotesDock({ items, activeProjectIds, onChange, loading, loadError, projects, onHoverJob, onOverlayChange, }) {
    const navigate = useNavigate();
    const narrow = useNarrow();
    const [dock, setDock] = useState(() => {
        const saved = loadNotesDockState();
        return window.matchMedia(NARROW_QUERY).matches ? { ...saved, mode: "min" } : saved;
    });
    const [dragging, setDragging] = useState(false);
    const panelRef = useRef(null);
    const [tab, setTab] = useState("followups");
    const [filter, setFilter] = useState("all");
    const { error: actionError, busyIds, onToggle, onSnooze } = useFollowUpActions(onChange);
    const [latest, setLatest] = useState(null);
    const [latestError, setLatestError] = useState(null);
    const [quickNoteOpen, setQuickNoteOpen] = useState(false);
    const [completing, setCompleting] = useState(() => new Set());
    async function markDone(row) {
        setCompleting((current) => new Set(current).add(row.id));
        try {
            await onToggle(row);
        }
        finally {
            setCompleting((current) => {
                const next = new Set(current);
                next.delete(row.id);
                return next;
            });
        }
    }
    const today = localIsoDate();
    const wide = dock.mode === "wide";
    useEffect(() => {
        onOverlayChange(narrow);
    }, [narrow, onOverlayChange]);
    useEffect(() => {
        if (narrow)
            setDock((current) => (current.mode === "min" ? current : { ...current, mode: "min" }));
    }, [narrow]);
    useEffect(() => {
        if (!narrow)
            saveNotesDockState(dock);
    }, [dock, narrow]);
    const toggleMin = useCallback(() => {
        setDock((current) => (current.mode === "min" ? { ...current, mode: current.last } : { ...current, mode: "min" }));
    }, []);
    const toggleWide = useCallback(() => {
        setDock((current) => {
            const next = current.mode === "wide" ? "std" : "wide";
            return { mode: next, last: next, width: widthForMode(next) };
        });
    }, []);
    useEffect(() => {
        function onKey(event) {
            if (event.key !== "]" || event.ctrlKey || event.metaKey || event.altKey)
                return;
            if (isTypingTarget(event.target))
                return;
            event.preventDefault();
            toggleMin();
        }
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [toggleMin]);
    function setOpenWidth(width) {
        const max = narrow ? Math.min(NOTES_DOCK_RESIZE_MAX, window.innerWidth - 16) : NOTES_DOCK_RESIZE_MAX;
        const next = Math.min(clampDockWidth(width), Math.max(max, 0));
        const mode = modeForWidth(next);
        setDock({ mode, last: mode, width: next });
    }
    function onHandlePointerDown(event) {
        if (event.button !== 0)
            return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        setDragging(true);
    }
    function onHandlePointerMove(event) {
        if (!dragging || !panelRef.current)
            return;
        const right = panelRef.current.getBoundingClientRect().right;
        setOpenWidth(right - event.clientX);
    }
    function onHandlePointerUp(event) {
        if (!dragging)
            return;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
            event.currentTarget.releasePointerCapture(event.pointerId);
        setDragging(false);
    }
    function onHandleKeyDown(event) {
        if (event.key === "ArrowLeft") {
            event.preventDefault();
            setOpenWidth(dock.width + 20);
        }
        else if (event.key === "ArrowRight") {
            event.preventDefault();
            setOpenWidth(dock.width - 20);
        }
    }
    const visible = useMemo(() => items.filter((row) => activeProjectIds.has(row.projectId)), [items, activeProjectIds]);
    const counts = useMemo(() => {
        const next = { all: visible.length, overdue: 0, today: 0, flagged: 0 };
        for (const row of visible) {
            if (row.type === "flag")
                next.flagged += 1;
            const bucket = bucketFor(row, today);
            if (bucket === "overdue" || bucket === "today")
                next[bucket] += 1;
        }
        return next;
    }, [visible, today]);
    const groups = useMemo(() => {
        const filtered = visible.filter((row) => matchesFilter(row, filter, today));
        return GROUPS.map((group) => ({
            ...group,
            rows: filtered.filter((row) => bucketFor(row, today) === group.id).sort(compareRows),
        })).filter((group) => group.rows.length > 0);
    }, [visible, filter, today]);
    const flaggedJobs = useMemo(() => {
        const byProject = new Map();
        for (const row of visible) {
            if (row.type !== "flag")
                continue;
            const entry = byProject.get(row.projectId);
            if (entry)
                entry.count += 1;
            else
                byProject.set(row.projectId, { projectId: row.projectId, jobNumber: row.jobNumber, jobName: row.jobName, count: 1 });
        }
        return [...byProject.values()].sort((a, b) => b.count - a.count || a.jobNumber.localeCompare(b.jobNumber, undefined, { numeric: true, sensitivity: "base" }));
    }, [visible]);
    const loadLatest = useCallback(async () => {
        try {
            const rows = await listAllProjectNotes();
            setLatest(rows.slice(0, LATEST_LIMIT));
            setLatestError(null);
        }
        catch (err) {
            setLatestError(err instanceof Error ? err.message : "Could not load notes.");
        }
    }, []);
    const latestRequested = tab === "latest" || latest !== null;
    useEffect(() => {
        if (!latestRequested)
            return;
        void loadLatest();
        return subscribeProjectNotesChanged(() => void loadLatest());
    }, [latestRequested, loadLatest]);
    function openFromRow(event, to) {
        const target = event.target;
        if (target instanceof Element && target.closest("button, input, a, select"))
            return;
        navigate(to);
    }
    const panelWidth = dock.mode === "min" ? NOTES_DOCK_MIN_WIDTH : dock.width;
    const className = [
        "notes-dock",
        narrow ? "notes-dock--overlay" : "",
        dock.mode === "min" ? "notes-dock--min" : "",
        dragging ? "notes-dock--dragging" : "",
    ]
        .filter(Boolean)
        .join(" ");
    const banner = loadError ?? actionError ?? (tab === "latest" ? latestError : null);
    if (dock.mode === "min") {
        return (_jsx("aside", { ref: panelRef, className: className, style: { width: panelWidth }, "aria-label": "Action items", children: _jsxs("button", { type: "button", className: "notes-dock-strip", "aria-label": `Show action items (${visible.length} open)`, "aria-expanded": false, onClick: toggleMin, children: [visible.length > 0 ? _jsx("span", { className: "notes-dock-strip-badge", children: visible.length }) : null, _jsx("span", { className: "notes-dock-strip-label", children: "Action items" })] }) }));
    }
    return (_jsxs("aside", { ref: panelRef, className: className, style: { width: panelWidth }, "aria-label": "Action items", children: [_jsx("div", { className: "notes-dock-handle", role: "separator", "aria-orientation": "vertical", "aria-label": "Resize action items panel", "aria-valuemin": 300, "aria-valuemax": NOTES_DOCK_RESIZE_MAX, "aria-valuenow": dock.width, tabIndex: 0, onPointerDown: onHandlePointerDown, onPointerMove: onHandlePointerMove, onPointerUp: onHandlePointerUp, onPointerCancel: onHandlePointerUp, onDoubleClick: toggleWide, onKeyDown: onHandleKeyDown }), _jsxs("div", { className: "notes-dock-inner", children: [_jsxs("div", { className: "notes-dock-head", children: [_jsx("h2", { children: "Action Items" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-icon btn-small", "aria-label": "Add quick note", title: "Quick note", onClick: () => setQuickNoteOpen(true), children: _jsx(PlusIcon, {}) }), _jsx("button", { type: "button", className: "btn btn-ghost btn-icon btn-small", "aria-label": "Collapse panel", title: "Collapse ( ] )", onClick: toggleMin, children: _jsx(CollapseIcon, {}) })] }), _jsxs("div", { className: "notes-dock-tabs", role: "tablist", "aria-label": "Action items", children: [_jsx(DockTab, { id: "followups", current: tab, onSelect: setTab, label: "Follow-ups", count: visible.length }), _jsx(DockTab, { id: "flags", current: tab, onSelect: setTab, label: "Flags", count: counts.flagged }), _jsx(DockTab, { id: "latest", current: tab, onSelect: setTab, label: "Latest notes" })] }), _jsxs("div", { className: "notes-dock-scroll", role: "tabpanel", onMouseLeave: () => onHoverJob(null), children: [banner ? (_jsx("div", { className: "banner banner-error", role: "alert", children: banner })) : null, tab === "followups" ? (loading ? (_jsx("p", { className: "muted", children: "Loading\u2026" })) : (_jsxs(_Fragment, { children: [_jsx("div", { className: "notes-dock-toolbar", children: _jsx("div", { className: "filter-chips", role: "group", "aria-label": "Filter follow-ups", children: FILTERS.map((item) => (_jsxs("button", { type: "button", className: `filter-chip${filter === item.id ? " filter-chip--active" : ""}`, "aria-pressed": filter === item.id, onClick: () => setFilter(item.id), children: [item.label, _jsx("span", { className: "projects-followups-count", children: counts[item.id] })] }, item.id))) }) }), groups.length === 0 ? _jsx("p", { className: "notes-dock-empty", children: "All clear" }) : null, groups.map((group) => (_jsxs("section", { "aria-label": group.label, children: [_jsx("h3", { className: `projects-followups-group-label${group.id === "overdue" ? " projects-followups-group-label--overdue" : ""}`, children: group.label }), _jsx("ul", { className: "notes-dock-list", children: group.rows.map((row) => {
                                                    const pill = datePill(row.followUpDate, today);
                                                    const busy = busyIds.has(row.id);
                                                    const label = noteLabel(row.body);
                                                    const title = firstLine(row.body) || label;
                                                    const showBody = wide && (row.body.trim() !== title || title.length > 60);
                                                    return (_jsxs("li", { className: "notes-dock-row", onMouseEnter: () => onHoverJob(row.jobNumber), onClick: (event) => openFromRow(event, `/projects/${row.projectId}/notes`), children: [_jsxs("div", { className: "notes-dock-row-lead", children: [_jsx("button", { type: "button", role: "checkbox", "aria-checked": completing.has(row.id), className: `notes-dock-check${completing.has(row.id) ? " is-done" : ""}`, disabled: busy, "aria-label": `Mark “${label}” done`, title: "Mark done", onClick: () => void markDone(row), children: _jsx("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.6", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: _jsx("path", { d: "M5 12.5 10 17.5 19 7" }) }) }), _jsx(SnoozeControl, { label: label, disabled: busy, onSnooze: (amount) => void onSnooze(row, amount) })] }), _jsxs("div", { className: "notes-dock-row-main", children: [_jsx(Link, { className: "notes-dock-row-title", to: `/projects/${row.projectId}/notes`, title: label, children: title }), _jsx("div", { className: "notes-dock-row-job", children: jobLabel(row) }), showBody ? _jsx("p", { className: "notes-dock-row-body", children: row.body.trim() }) : null] }), _jsx("div", { className: "notes-dock-row-side", children: pill ? (_jsx("span", { className: `projects-followups-date projects-followups-date--${pill.tone}`, children: pill.text })) : (_jsx("span", { className: "projects-followups-date projects-followups-date--none", children: "\u2014" })) })] }, row.id));
                                                }) })] }, group.id)))] }))) : null, tab === "flags" ? (loading ? (_jsx("p", { className: "muted", children: "Loading\u2026" })) : flaggedJobs.length === 0 ? (_jsx("p", { className: "notes-dock-empty", children: "All clear" })) : (_jsx("ul", { className: "notes-dock-list", children: flaggedJobs.map((job) => (_jsxs("li", { className: "notes-dock-row", onMouseEnter: () => onHoverJob(job.jobNumber), onClick: (event) => openFromRow(event, `/projects/${job.projectId}`), children: [_jsx("div", { className: "notes-dock-row-main", children: _jsx(Link, { className: "notes-dock-row-title", to: `/projects/${job.projectId}`, children: jobLabel(job) }) }), _jsxs("span", { className: "projects-followups-pill projects-followups-pill--overdue", children: [job.count, " flag", job.count === 1 ? "" : "s"] })] }, job.projectId))) }))) : null, tab === "latest" ? (latest === null ? (latestError ? null : _jsx("p", { className: "muted", children: "Loading\u2026" })) : latest.length === 0 ? (_jsx("p", { className: "notes-dock-empty", children: "All clear" })) : (_jsx("ul", { className: "notes-dock-list", children: latest.map((note) => {
                                    const title = firstLine(note.body) || noteLabel(note.body);
                                    return (_jsx("li", { className: "notes-dock-row", onMouseEnter: () => onHoverJob(note.jobNumber), onClick: (event) => openFromRow(event, `/projects/${note.project_id}/notes`), children: _jsxs("div", { className: "notes-dock-row-main", children: [_jsx(Link, { className: "notes-dock-row-title", to: `/projects/${note.project_id}/notes`, title: noteLabel(note.body), children: title }), _jsx("div", { className: "notes-dock-row-job", children: [
                                                        note.jobNumber || note.jobName || "Untitled job",
                                                        relativeTime(note.created_at),
                                                        note.updated_by_name?.trim() ? `edited by ${note.updated_by_name.trim()}` : "",
                                                    ].filter(Boolean).join(" · ") }), wide && note.body.trim() !== title ? _jsx("p", { className: "notes-dock-row-body", children: note.body.trim() }) : null] }) }, note.id));
                                }) }))) : null] })] }), quickNoteOpen ? _jsx(QuickNoteModal, { projects: projects, onClose: () => setQuickNoteOpen(false) }) : null] }));
}
function DockTab({ id, current, onSelect, label, count, }) {
    const selected = id === current;
    return (_jsxs("button", { type: "button", role: "tab", "aria-selected": selected, className: "notes-dock-tab", onClick: () => onSelect(id), children: [label, count !== undefined ? _jsx("span", { className: "notes-dock-tab-count", children: count }) : null] }));
}
function PlusIcon() {
    return (_jsxs("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", "aria-hidden": true, children: [_jsx("line", { x1: "12", y1: "5", x2: "12", y2: "19" }), _jsx("line", { x1: "5", y1: "12", x2: "19", y2: "12" })] }));
}
function CollapseIcon() {
    return (_jsxs("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: [_jsx("polyline", { points: "9 18 15 12 9 6" }), _jsx("line", { x1: "19", y1: "5", x2: "19", y2: "19" })] }));
}
