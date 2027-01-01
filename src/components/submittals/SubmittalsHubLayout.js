import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Navigate, Outlet, useLocation, useOutletContext } from "react-router-dom";
import { projectHasFrp, projectHasWallcovering } from "../../lib/jobInfo";
import { SubmittalsHubTabs } from "./SubmittalsHubTabs";
export function SubmittalsHubLayout() {
    const ctx = useOutletContext();
    const { project, projectId } = ctx;
    const location = useLocation();
    const base = `/projects/${projectId}/submittals`;
    const showWc = projectHasWallcovering(project.jobInfo);
    const showFrp = projectHasFrp(project.jobInfo);
    const onHiddenTrade = (!showWc && location.pathname.startsWith(`${base}/wallcovering`)) ||
        (!showFrp && location.pathname.startsWith(`${base}/frp`));
    return (_jsxs("div", { className: "submittals-hub stack", children: [_jsx(SubmittalsHubTabs, {}), onHiddenTrade ? _jsx(Navigate, { to: base, replace: true }) : _jsx(Outlet, { context: ctx })] }));
}
