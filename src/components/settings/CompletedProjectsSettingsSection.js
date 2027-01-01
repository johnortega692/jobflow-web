import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { deleteCompletedProject, listCompletedProjectsForAdmin, } from "../../lib/projectDelete";
import { formatDateTime } from "../../lib/strings";
export function CompletedProjectsSettingsSection() {
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const [confirmId, setConfirmId] = useState(null);
    const [confirmText, setConfirmText] = useState("");
    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        const { rows: next, error: err } = await listCompletedProjectsForAdmin();
        setLoading(false);
        if (err)
            setError(err);
        else
            setRows(next);
    }, []);
    useEffect(() => {
        void load();
    }, [load]);
    function projectLabel(row) {
        return `${row.job_number} ${row.job_name}`.trim();
    }
    function startConfirm(row) {
        setConfirmId(row.id);
        setConfirmText("");
        setMessage(null);
        setError(null);
    }
    function cancelConfirm() {
        setConfirmId(null);
        setConfirmText("");
    }
    async function onDelete(row) {
        const expected = row.job_number.trim();
        if (confirmText.trim() !== expected) {
            setError(`Type the job number "${expected}" to confirm deletion.`);
            return;
        }
        setBusyId(row.id);
        setError(null);
        setMessage(null);
        const err = await deleteCompletedProject(row.id);
        setBusyId(null);
        if (err) {
            setError(err);
            return;
        }
        setConfirmId(null);
        setConfirmText("");
        setMessage(`Deleted ${projectLabel(row)} and all related JobFlow data.`);
        setRows((prev) => prev.filter((r) => r.id !== row.id));
    }
    return (_jsxs("section", { className: "stack", children: [_jsx("div", { className: "settings-section-head", children: _jsxs("div", { children: [_jsx("h2", { children: "Completed projects" }), _jsxs("p", { className: "muted", style: { margin: "4px 0 0", maxWidth: 560 }, children: ["Permanently remove projects that were marked ", _jsx("strong", { children: "Done" }), " in JobFlow (admin) or Manpower \u2192 Admin. This deletes RFIs, submittals, work orders, activity history, and uploaded files for that job from JobFlow. Receipt photos are already deleted when the job is marked done."] })] }) }), error && _jsx("div", { className: "banner banner-error", children: error }), message && _jsx("div", { className: "banner banner-ok", children: message }), loading ? (_jsx("p", { className: "muted", children: "Loading completed projects\u2026" })) : rows.length === 0 ? (_jsx("p", { className: "muted", children: "No completed projects ready for deletion. Mark a project completed under Dashboard (admin) or in Manpower \u2192 Admin first." })) : (_jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Job #" }), _jsx("th", { children: "Name" }), _jsx("th", { children: "Marked done" }), _jsx("th", {})] }) }), _jsx("tbody", { children: rows.map((row) => (_jsxs("tr", { children: [_jsx("td", { children: row.job_number }), _jsx("td", { children: row.job_name || "—" }), _jsx("td", { className: "muted", children: row.marked_done_at ? formatDateTime(row.marked_done_at) : "—" }), _jsx("td", { children: confirmId === row.id ? (_jsxs("div", { className: "stack", style: { minWidth: 220 }, children: [_jsxs("label", { className: "small", children: ["Type ", _jsx("strong", { children: row.job_number }), " to confirm", _jsx("input", { value: confirmText, onChange: (e) => setConfirmText(e.target.value), autoFocus: true, disabled: busyId === row.id })] }), _jsxs("div", { className: "row-gap", children: [_jsx("button", { type: "button", className: "btn btn-danger-soft btn-sm", disabled: busyId === row.id, onClick: () => void onDelete(row), children: busyId === row.id ? "Deleting…" : "Delete permanently" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: busyId === row.id, onClick: cancelConfirm, children: "Cancel" })] })] })) : (_jsx("button", { type: "button", className: "btn btn-danger-soft btn-sm", onClick: () => startConfirm(row), children: "Delete\u2026" })) })] }, row.id))) })] }) }))] }));
}
