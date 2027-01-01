import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useRef, useState } from "react";
import { paintTrackerJobLabel, projectHasWallcovering, wcTrackerJobLabel } from "../../lib/jobInfo";
import { resolveWcTrackerLines } from "../../lib/fieldTrackerProject";
import { trackerLineTrade } from "../../types/fieldTracker";
import { parseProjectTradeData } from "../../types/tradeDocuments";
import { PaintTrackerStatusSection } from "./PaintTrackerStatusSection";
import { WcTrackerStatusSection } from "./WcTrackerStatusSection";
import { ProcurementLogPanel } from "./ProcurementLogPanel";
export function JobTrackerPanel({ project, projectId, onOpenJobSetup, onProjectUpdate, editorMode, initialTab, onTabChange, }) {
    const hasWc = projectHasWallcovering(project.jobInfo);
    const hasPaintOrders = resolveWcTrackerLines(parseProjectTradeData(project.data)).some((line) => trackerLineTrade(line) === "paint");
    const showLog = Boolean(editorMode) && (hasWc || hasPaintOrders);
    const [tab, setTab] = useState(initialTab ?? "paint");
    const leaveWallcoveringRef = useRef((proceed) => proceed());
    const registerWallcoveringLeave = useCallback((guard) => {
        leaveWallcoveringRef.current = guard ?? ((proceed) => proceed());
    }, []);
    const activeTab = tab === "wallcovering" && hasWc ? "wallcovering" : tab === "log" && showLog ? "log" : "paint";
    function selectTab(next) {
        const apply = () => {
            setTab(next);
            onTabChange?.(next);
        };
        if (activeTab === "wallcovering" && next !== activeTab) {
            leaveWallcoveringRef.current(apply);
            return;
        }
        apply();
    }
    return (_jsxs("section", { className: editorMode ? "stack job-dashboard-tracker job-dashboard-tracker--editor" : "card job-dashboard-tracker", children: [!editorMode && (_jsxs("div", { className: "job-tracker-header", children: [_jsx("h3", { className: "job-dashboard-section-title", children: "Job Tracker" }), _jsx("div", { className: "job-tracker-header-actions", children: _jsxs("div", { className: "job-tracker-tabs", role: "tablist", "aria-label": "Tracker sheet", children: [_jsx("button", { type: "button", role: "tab", id: "job-tracker-tab-paint", "aria-selected": activeTab === "paint", "aria-controls": "job-tracker-panel-paint", className: `job-tracker-tab${activeTab === "paint" ? " job-tracker-tab--active" : ""}`, onClick: () => selectTab("paint"), children: "Paint" }), hasWc && (_jsx("button", { type: "button", role: "tab", id: "job-tracker-tab-wc", "aria-selected": activeTab === "wallcovering", "aria-controls": "job-tracker-panel-wc", className: `job-tracker-tab${activeTab === "wallcovering" ? " job-tracker-tab--active" : ""}`, onClick: () => selectTab("wallcovering"), children: "Wallcovering" }))] }) })] })), editorMode && (hasWc || showLog) && (_jsxs("div", { className: "job-tracker-tabs job-tracker-tabs--underline", role: "tablist", "aria-label": "Tracker sheet", children: [_jsx("button", { type: "button", role: "tab", id: "job-tracker-tab-paint", "aria-selected": activeTab === "paint", "aria-controls": "job-tracker-panel-paint", className: `job-tracker-tab${activeTab === "paint" ? " job-tracker-tab--active" : ""}`, onClick: () => selectTab("paint"), children: "Paint" }), hasWc ? (_jsx("button", { type: "button", role: "tab", id: "job-tracker-tab-wc", "aria-selected": activeTab === "wallcovering", "aria-controls": "job-tracker-panel-wc", className: `job-tracker-tab${activeTab === "wallcovering" ? " job-tracker-tab--active" : ""}`, onClick: () => selectTab("wallcovering"), children: "Wallcovering" })) : null, showLog ? (_jsx("button", { type: "button", role: "tab", id: "job-tracker-tab-log", "aria-selected": activeTab === "log", "aria-controls": "job-tracker-panel-log", className: `job-tracker-tab${activeTab === "log" ? " job-tracker-tab--active" : ""}`, onClick: () => selectTab("log"), children: "Procurement Log" })) : null] })), activeTab !== "log" && !(editorMode && activeTab === "paint") && (_jsx("p", { className: "muted small job-tracker-job-label", children: activeTab === "paint" ? paintTrackerJobLabel(project) : wcTrackerJobLabel(project) })), activeTab === "paint" ? (_jsxs("div", { id: "job-tracker-panel-paint", role: "tabpanel", "aria-labelledby": "job-tracker-tab-paint", children: [_jsx(PaintTrackerStatusSection, { project: project, projectId: projectId, onOpenJobSetup: onOpenJobSetup, onProjectUpdate: onProjectUpdate, showStatusPills: !editorMode, editorMode: editorMode }), editorMode ? (_jsx(WcTrackerStatusSection, { project: project, projectId: projectId, onProjectUpdate: onProjectUpdate, lineTrade: "paint" })) : null] })) : activeTab === "wallcovering" ? (_jsx("div", { id: "job-tracker-panel-wc", role: "tabpanel", "aria-labelledby": "job-tracker-tab-wc", children: _jsx(WcTrackerStatusSection, { project: project, projectId: projectId, onOpenJobSetup: onOpenJobSetup, onProjectUpdate: onProjectUpdate, onRegisterLeave: registerWallcoveringLeave }) })) : (_jsx("div", { id: "job-tracker-panel-log", role: "tabpanel", "aria-labelledby": "job-tracker-tab-log", children: _jsx(ProcurementLogPanel, { project: project, projectId: projectId }) }))] }));
}
