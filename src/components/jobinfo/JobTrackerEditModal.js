import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { JobTrackerPanel } from "./JobTrackerPanel";
export function JobTrackerEditModal({ open, project, projectId, onClose, onOpenJobSetup, onProjectUpdate, }) {
    if (!open)
        return null;
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack job-tracker-edit-modal", role: "dialog", "aria-labelledby": "job-tracker-edit-title", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsx("h2", { id: "job-tracker-edit-title", className: "job-dashboard-section-title", children: "Edit job tracker" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: onClose, children: "Close" })] }), _jsx(JobTrackerPanel, { project: project, projectId: projectId, onOpenJobSetup: () => {
                        onClose();
                        onOpenJobSetup();
                    }, onProjectUpdate: onProjectUpdate, editorMode: true })] }) }));
}
