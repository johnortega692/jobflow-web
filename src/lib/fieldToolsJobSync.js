import { icbiSuperintendent, jobFullAddressOneLine, projectTradeJobIdentities } from "./jobInfo";
import { supabase } from "./supabase";
function fieldToolsSuperintendent(project) {
    return icbiSuperintendent(project.jobInfo);
}
export async function upsertFieldToolsJob(project, identity, projectId) {
    const jobNumber = identity.jobNumber.trim();
    if (!jobNumber)
        throw new Error("Job number is required.");
    const { error } = await supabase.rpc("upsert_field_tools_job", {
        p_job_number: jobNumber,
        p_job_name: identity.jobName.trim(),
        p_address: jobFullAddressOneLine(project, project.jobInfo),
        p_superintendent: fieldToolsSuperintendent(project),
        p_project_id: projectId ?? null,
    });
    if (error)
        throw new Error(error.message);
}
export async function syncProjectTradeJobsToFieldTools(project, projectId) {
    const identities = projectTradeJobIdentities(project);
    if (!identities.length) {
        return [
            {
                contract: "paint",
                contractLabel: "Paint",
                jobNumber: "",
                jobName: "",
                manpowerName: "",
                ok: false,
                message: "Add a job number before syncing to Field Tools.",
            },
        ];
    }
    const rows = [];
    for (const identity of identities) {
        try {
            await upsertFieldToolsJob(project, identity, projectId);
            rows.push({
                ...identity,
                ok: true,
                message: `Registered ${identity.jobNumber} in Field Tools.`,
            });
        }
        catch (e) {
            rows.push({
                ...identity,
                ok: false,
                message: e instanceof Error ? e.message : "Field Tools sync failed.",
            });
        }
    }
    return rows;
}
