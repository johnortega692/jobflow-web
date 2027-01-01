import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { fieldViewRpcAuthArgs, loadFieldViewSession, noteFieldViewSessionFailure } from "../../lib/fieldViewAuth";
import { supabase } from "../../lib/supabase";
import { FieldEmptyPanel, FieldLoadingPanel, useFieldDashboard } from "./FieldDashboardLayout";
import "./FieldChangesPage.css";
function asRecord(value) {
    return value && typeof value === "object" ? value : null;
}
function mapChange(value) {
    const record = asRecord(value);
    if (!record)
        return null;
    const kind = record.kind === "pending" || record.kind === "approved" || record.kind === "rejected"
        ? record.kind
        : record.kind === "proceed"
            ? "approved"
            : record.kind === "stop"
                ? "rejected"
                : null;
    const id = String(record.id ?? "");
    const projectId = String(record.project_id ?? "");
    if (!kind || !id || !projectId)
        return null;
    return {
        id,
        projectId,
        jobNumber: String(record.job_number ?? "").trim(),
        jobName: String(record.job_name ?? "").trim(),
        corNumber: String(record.cor_number ?? "").trim(),
        description: String(record.description ?? "").trim(),
        area: String(record.area ?? "").trim(),
        coNumber: String(record.co_number ?? "").trim(),
        kind,
    };
}
async function loadReleasedChanges() {
    const { data, error } = await supabase.rpc("field_view_list_released_changes", fieldViewRpcAuthArgs(loadFieldViewSession()));
    if (error)
        throw new Error(error.message);
    const rows = Array.isArray(data) ? data : [];
    return rows.flatMap((row) => {
        const change = mapChange(row);
        return change ? [change] : [];
    });
}
async function clearStop(id) {
    const { error } = await supabase.rpc("field_view_clear_change_stop", { p_id: id, ...fieldViewRpcAuthArgs(loadFieldViewSession()) });
    if (error)
        throw new Error(error.message);
}
export function FieldChangesPage() {
    const { toast } = useFieldDashboard();
    const [changes, setChanges] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [clearingId, setClearingId] = useState(null);
    const [search, setSearch] = useState("");
    const [expanded, setExpanded] = useState({});
    const [allExpanded, setAllExpanded] = useState(false);
    useEffect(() => {
        let cancelled = false;
        loadReleasedChanges()
            .then((rows) => {
            if (!cancelled)
                setChanges(rows);
        })
            .catch((err) => {
            const message = err instanceof Error ? err.message : "Could not load released changes.";
            if (noteFieldViewSessionFailure(message))
                return;
            if (!cancelled)
                setError(message);
        })
            .finally(() => {
            if (!cancelled)
                setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, []);
    const groups = useMemo(() => {
        const query = search.trim().toLowerCase();
        const visible = changes.filter((change) => {
            if (!query)
                return true;
            return [change.jobNumber, change.jobName, change.corNumber, change.description, change.area, change.coNumber]
                .join(" ")
                .toLowerCase()
                .includes(query);
        });
        const byProject = new Map();
        for (const change of visible) {
            const group = byProject.get(change.projectId) ?? {
                projectId: change.projectId,
                jobNumber: change.jobNumber,
                jobName: change.jobName,
                changes: [],
            };
            group.changes.push(change);
            byProject.set(change.projectId, group);
        }
        return [...byProject.values()].map((group) => ({
            ...group,
            changes: [...group.changes].sort((a, b) => a.corNumber.localeCompare(b.corNumber)),
        }));
    }, [changes, search]);
    const searching = search.trim().length > 0;
    function toggleCard(projectId, open) {
        setAllExpanded(false);
        setExpanded((prev) => ({ ...prev, [projectId]: !open }));
    }
    function toggleExpandAll() {
        const next = !allExpanded;
        setAllExpanded(next);
        const patch = {};
        groups.forEach((group) => {
            patch[group.projectId] = next;
        });
        setExpanded(patch);
    }
    async function onClear(change) {
        setClearingId(change.id);
        setError(null);
        try {
            await clearStop(change.id);
            setChanges((prev) => prev.filter((row) => row.id !== change.id));
            toast(`${change.corNumber} cleared`);
        }
        catch (err) {
            const message = err instanceof Error ? err.message : "Could not clear the stop.";
            if (!noteFieldViewSessionFailure(message))
                setError(message);
        }
        finally {
            setClearingId(null);
        }
    }
    if (loading)
        return _jsx(FieldLoadingPanel, { message: "Loading released changes\u2026" });
    return (_jsxs("div", { className: "field-changes", children: [_jsx("input", { className: "input field-changes-search", value: search, placeholder: "Search jobs or CO numbers", "aria-label": "Search released changes", onChange: (event) => setSearch(event.target.value) }), error && _jsx("div", { className: "banner banner-error", children: error }), changes.length === 0 ? (_jsx("div", { className: "loading-panel", children: "No change orders yet." })) : groups.length === 0 ? (_jsx(FieldEmptyPanel, {})) : (_jsxs("div", { className: "field-mobile-list", children: [_jsxs("div", { className: "groups-toolbar", children: [_jsx("button", { type: "button", className: "expand-all-btn", onClick: toggleExpandAll, children: allExpanded ? "Collapse All" : "Expand All" }), _jsxs("span", { className: "groups-count", children: [groups.length, " job", groups.length === 1 ? "" : "s"] })] }), groups.map((group) => {
                        const open = expanded[group.projectId] ?? searching;
                        const label = [group.jobNumber, group.jobName].filter(Boolean).join(" ");
                        return (_jsxs("section", { className: `job-group field-mobile-card-wrap${open ? " open" : ""}`, children: [_jsxs("button", { type: "button", className: `group-header field-changes-job-header${open ? " open" : ""}`, "aria-expanded": open, "aria-label": `${open ? "Collapse" : "Expand"} ${label || "job"}`, onClick: () => toggleCard(group.projectId, open), children: [_jsx("span", { className: `gh-chevron${open ? " open" : ""}`, "aria-hidden": true, children: "\u25B6" }), _jsxs("span", { className: "field-changes-job-label", children: [_jsx("span", { className: "field-mobile-job", children: group.jobNumber || "Job" }), _jsx("span", { className: "field-mobile-title", children: group.jobName })] }), _jsx("span", { className: "field-changes-job-count", children: group.changes.length })] }), open && (_jsx("ul", { className: "field-changes-list", children: group.changes.map((change) => (_jsxs("li", { className: `field-change field-change--${change.kind}`, children: [_jsx("div", { className: "field-change-kind", children: change.kind === "pending" ? "Pending" : change.kind === "approved" ? "Approved" : "Rejected" }), _jsxs("div", { className: "field-change-title", children: [change.kind === "approved" && change.coNumber ? change.coNumber : change.corNumber, change.description ? ` · ${change.description.split("\n")[0]}` : ""] }), change.description.includes("\n") ? (_jsx("div", { className: "field-change-desc", children: change.description.split("\n").slice(1).join("\n").trim() })) : null, change.kind === "pending" ? _jsx("div", { className: "field-change-note", children: "Do not start this work." }) : null, change.kind === "approved" && !change.coNumber ? (_jsx("div", { className: "field-change-note", children: "CO number is not in yet." })) : null, change.area ? _jsx("div", { className: "field-change-area", children: change.area }) : null, change.kind === "rejected" && (_jsx("button", { type: "button", className: "btn field-change-clear", disabled: clearingId === change.id, onClick: () => void onClear(change), children: clearingId === change.id ? "Clearing…" : "Cleared" }))] }, change.id))) }))] }, group.projectId));
                    })] }))] }));
}
