import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { syncProjectTradeJobsToFieldTools } from "../../lib/fieldToolsJobSync";
import { projectTradeJobIdentities } from "../../lib/jobInfo";
import { getProjectFieldAppVisibility, setProjectFieldAppVisibility, } from "../../lib/projectFieldAppVisibility";
import { registerProjectTradeJobsInManpower } from "../../lib/registerProjectTradeJobs";
import { fieldAppsSyncReady, syncProjectTradeApps } from "../../lib/tradeAppsSync";
export function TradeAppsSyncSection({ project, projectId, embedded }) {
    const identities = useMemo(() => projectTradeJobIdentities(project), [project]);
    const [busy, setBusy] = useState(null);
    const [status, setStatus] = useState(null);
    const [error, setError] = useState(null);
    const [hiddenFromFieldApps, setHiddenFromFieldApps] = useState(false);
    const [visibilityLoaded, setVisibilityLoaded] = useState(false);
    useEffect(() => {
        let cancelled = false;
        setVisibilityLoaded(false);
        void (async () => {
            try {
                const hidden = await getProjectFieldAppVisibility(projectId);
                if (!cancelled)
                    setHiddenFromFieldApps(hidden);
            }
            catch {
                if (!cancelled)
                    setHiddenFromFieldApps(false);
            }
            finally {
                if (!cancelled)
                    setVisibilityLoaded(true);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [projectId]);
    async function runSync(mode) {
        setBusy(mode);
        setError(null);
        setStatus(null);
        try {
            if (mode === "both") {
                const result = await syncProjectTradeApps(project, projectId);
                if (result.errors.length)
                    setError(result.errors.join(" "));
                if (result.messages.length)
                    setStatus(result.messages.join(" · "));
                return;
            }
            if (mode === "field") {
                const rows = await syncProjectTradeJobsToFieldTools(project, projectId);
                const failed = rows.filter((r) => !r.ok);
                if (failed.length)
                    setError(failed.map((r) => `${r.contractLabel}: ${r.message}`).join(" "));
                else {
                    setStatus(rows.length === 1
                        ? `Field Tools: ${rows[0].jobNumber}${hiddenFromFieldApps ? " (hidden)" : " registered"}.`
                        : `Field Tools: ${rows.map((r) => r.jobNumber).join(", ")}${hiddenFromFieldApps ? " (hidden)" : " registered"}.`);
                }
                return;
            }
            if (hiddenFromFieldApps) {
                setStatus("Manpower sync skipped — project is hidden from Field Tools and Manpower Cal.");
                return;
            }
            const { rows, error: rpcError } = await registerProjectTradeJobsInManpower(projectId, project);
            if (rpcError) {
                setError(rpcError);
                return;
            }
            const failed = rows.filter((r) => !r.ok);
            if (failed.length)
                setError(failed.map((r) => `${r.contractLabel}: ${r.message}`).join(" "));
            else {
                setStatus(rows.length === 1
                    ? `Manpower: ${rows[0].manpowerName} registered.`
                    : `Manpower: ${rows.map((r) => r.manpowerName).join("; ")} registered.`);
            }
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Sync failed.");
        }
        finally {
            setBusy(null);
        }
    }
    async function onToggleVisibility(nextHidden) {
        setBusy("visibility");
        setError(null);
        setStatus(null);
        try {
            await setProjectFieldAppVisibility(projectId, nextHidden);
            setHiddenFromFieldApps(nextHidden);
            setStatus(nextHidden
                ? "Project hidden from Field Tools, Field View, digest emails, order history, and Manpower Cal."
                : "Project visible in Field Tools, Field View, digest emails, order history, and Manpower Cal.");
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not update visibility.");
        }
        finally {
            setBusy(null);
        }
    }
    if (!identities.length)
        return null;
    const ready = fieldAppsSyncReady(project);
    const body = (_jsxs(_Fragment, { children: [_jsx("p", { className: "muted small", children: "Job numbers register in the Field Tools order app and Manpower hours tracker. When PM, super, address, and job # are filled, saving job setup syncs automatically. Dual-contract jobs register each trade job # separately." }), _jsxs("label", { className: "checkbox-row paint-tracker-flag", children: [_jsx("input", { type: "checkbox", checked: hiddenFromFieldApps, disabled: !visibilityLoaded || busy !== null, onChange: (e) => void onToggleVisibility(e.target.checked) }), _jsxs("span", { children: ["Hide from Field Tools ordering, Field View, digest emails, order history, and Manpower Cal", hiddenFromFieldApps ? " (hidden)" : ""] })] }), _jsx("ul", { className: "trade-apps-sync-list muted small", children: identities.map((identity) => (_jsxs("li", { children: [_jsx("strong", { children: identity.contractLabel }), " \u2014 ", identity.jobNumber, identity.jobName ? ` · ${identity.jobName}` : ""] }, identity.contract))) }), !ready && (_jsx("p", { className: "muted small", children: "Auto-sync on save needs job #, job address, Field Request PM, and Field Request Super." })), error && _jsx("div", { className: "banner banner-error", children: error }), status && _jsx("div", { className: "banner banner-ok", children: status }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: busy !== null, onClick: () => void runSync("both"), children: busy === "both" ? "Syncing…" : "Sync all to Field & Manpower" }), _jsx("button", { type: "button", className: "btn btn-ghost", disabled: busy !== null, onClick: () => void runSync("field"), children: busy === "field" ? "Syncing…" : "Field Tools only" }), _jsx("button", { type: "button", className: "btn btn-ghost", disabled: busy !== null || hiddenFromFieldApps, onClick: () => void runSync("manpower"), children: busy === "manpower" ? "Registering…" : "Manpower only" })] })] }));
    if (embedded) {
        return (_jsxs("section", { className: "job-section card stack job-setup-tab-section", children: [_jsx("h3", { className: "job-setup-tab-section-title", children: "Field Tools & Manpower" }), body] }));
    }
    return (_jsxs("details", { className: "job-section card stack", children: [_jsx("summary", { className: "job-section-summary", children: _jsx("h3", { children: "Field Tools & Manpower" }) }), body] }));
}
