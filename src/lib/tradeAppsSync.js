import { syncProjectTradeJobsToFieldTools } from "./fieldToolsJobSync";
import { icbiProjectManager, icbiSuperintendent, projectTradeJobIdentities } from "./jobInfo";
import { getProjectFieldAppVisibility } from "./projectFieldAppVisibility";
import { registerProjectTradeJobsInManpower } from "./registerProjectTradeJobs";
/** Minimum job setup fields before auto-syncing to Field Tools / Manpower. */
export function fieldAppsSyncReady(project) {
    const j = project.jobInfo;
    return Boolean(project.job_number.trim() &&
        project.job_address.trim() &&
        icbiProjectManager(j).trim() &&
        icbiSuperintendent(j).trim());
}
export async function syncProjectTradeApps(project, projectId) {
    const identities = projectTradeJobIdentities(project);
    const messages = [];
    const errors = [];
    if (!identities.length) {
        return {
            ok: false,
            messages: [],
            errors: ["Add a job number before syncing to Field Tools and Manpower."],
            fieldTools: [],
            manpower: [],
        };
    }
    const hidden = await getProjectFieldAppVisibility(projectId).catch(() => false);
    const fieldTools = await syncProjectTradeJobsToFieldTools(project, projectId);
    for (const row of fieldTools) {
        if (row.ok) {
            messages.push(hidden ? `Field Tools · ${row.jobNumber} (hidden)` : `Field Tools · ${row.jobNumber}`);
        }
        else
            errors.push(`Field Tools · ${row.contractLabel}: ${row.message}`);
    }
    let manpower = [];
    let rpcError = null;
    if (hidden) {
        messages.push("Manpower: skipped (project hidden from Field Tools and Manpower Cal).");
    }
    else {
        const result = await registerProjectTradeJobsInManpower(projectId, project);
        manpower = result.rows;
        rpcError = result.error;
    }
    if (rpcError)
        errors.push(`Manpower: ${rpcError}`);
    else {
        for (const row of manpower) {
            if (row.ok)
                messages.push(`Manpower · ${row.manpowerName}`);
            else
                errors.push(`Manpower · ${row.contractLabel}: ${row.message}`);
        }
    }
    return {
        ok: errors.length === 0,
        messages,
        errors,
        fieldTools,
        manpower,
    };
}
