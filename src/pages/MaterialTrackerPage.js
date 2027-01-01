import { jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { useOutletContext, useSearchParams } from "react-router-dom";
import { JobTrackerPanel } from "../components/jobinfo/JobTrackerPanel";
export function MaterialTrackerPage() {
    const { project: initial, projectId, setProject: setProjectCtx } = useOutletContext();
    const [project, setProject] = useState(initial);
    const [searchParams] = useSearchParams();
    useEffect(() => {
        setProject(initial);
    }, [initial]);
    const tabParam = searchParams.get("tab");
    const initialTab = tabParam === "wallcovering" ? "wallcovering" : tabParam === "log" ? "log" : "paint";
    function onProjectUpdate(next) {
        setProject(next);
        setProjectCtx(next);
    }
    return (_jsx("div", { className: "stack material-tracker-page", children: _jsx("div", { className: "card stack", children: _jsx(JobTrackerPanel, { project: project, projectId: projectId, onProjectUpdate: onProjectUpdate, initialTab: initialTab, editorMode: true }) }) }));
}
