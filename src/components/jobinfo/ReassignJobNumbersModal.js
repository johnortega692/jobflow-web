import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { findOtherProjectWithJobNumber, paintWcReassignMode, reassignCurrentJobNumberToWallcovering, swapPaintAndWallcoveringJobNumbers, } from "../../lib/reassignPaintWallcovering";
export function ReassignJobNumbersModal({ open, project, projectId, onClose, onApply }) {
    const mode = paintWcReassignMode(project);
    const [newPaintJobNumber, setNewPaintJobNumber] = useState("");
    const [error, setError] = useState(null);
    const [checking, setChecking] = useState(false);
    useEffect(() => {
        if (!open)
            return;
        setNewPaintJobNumber("");
        setError(null);
    }, [open, project.job_number, project.jobInfo.wc_job_number]);
    useEffect(() => {
        if (!open)
            return;
        function onKey(e) {
            if (e.key === "Escape")
                onClose();
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);
    if (!open)
        return null;
    const currentPaint = project.job_number.trim();
    const currentWc = project.jobInfo.wc_job_number.trim();
    async function confirmReassign() {
        const result = reassignCurrentJobNumberToWallcovering(project, newPaintJobNumber);
        if (!result.ok) {
            setError(result.error);
            return;
        }
        setChecking(true);
        setError(null);
        const duplicate = await findOtherProjectWithJobNumber(result.job_number, projectId);
        setChecking(false);
        if (duplicate) {
            const status = duplicate.isDone ? "marked completed" : "still active";
            const existingName = duplicate.job_name.trim() || "Untitled job";
            const ok = window.confirm(`Job number "${duplicate.job_number}" is already used by "${existingName}" (${status}).\n\nUse it as this project's paint job # anyway?`);
            if (!ok)
                return;
        }
        onApply(result);
    }
    function confirmSwap() {
        const result = swapPaintAndWallcoveringJobNumbers(project);
        if (!result.ok) {
            setError(result.error);
            return;
        }
        onApply(result);
    }
    return (_jsx("div", { className: "modal-backdrop job-info-reassign-backdrop", role: "presentation", onClick: onClose, children: _jsx("div", { className: "modal card stack job-info-reassign-modal", role: "dialog", "aria-labelledby": "reassign-job-numbers-title", "aria-modal": "true", onClick: (e) => e.stopPropagation(), children: mode === "swap" ? (_jsxs(_Fragment, { children: [_jsx("h3", { id: "reassign-job-numbers-title", children: "Swap paint and wallcovering job numbers" }), _jsx("p", { className: "muted small", children: "Use this when the office flipped the two contract numbers. Paint submittals stay on this project; generate PDFs again after Save so covers use the new paint number." }), _jsxs("p", { children: ["Paint ", _jsx("strong", { children: currentPaint }), project.job_name.trim() ? ` · ${project.job_name.trim()}` : "", " becomes wallcovering."] }), _jsxs("p", { children: ["Wallcovering ", _jsx("strong", { children: currentWc }), project.jobInfo.wc_job_name.trim() ? ` · ${project.jobInfo.wc_job_name.trim()}` : "", " ", "becomes paint."] }), error && _jsx("p", { className: "banner banner-error", children: error }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: confirmSwap, children: "Swap numbers" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] })) : (_jsxs(_Fragment, { children: [_jsx("h3", { id: "reassign-job-numbers-title", children: "This job # is actually wallcovering" }), _jsxs("p", { className: "muted small", children: ["Keeps this project, moves ", _jsx("strong", { children: currentPaint || "the current job #" }), " to wallcovering, and sets a new paint job #. Paint submittals stay on this project; generate PDFs after Save so they show the new paint number."] }), _jsxs("label", { children: ["Real paint job #", _jsx("input", { value: newPaintJobNumber, onChange: (e) => setNewPaintJobNumber(e.target.value), placeholder: "Paint contract number", autoFocus: true, onKeyDown: (e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        void confirmReassign();
                                    }
                                } })] }), error && _jsx("p", { className: "banner banner-error", children: error }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: checking, onClick: () => void confirmReassign(), children: checking ? "Checking…" : "Move current # to wallcovering" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] })) }) }));
}
