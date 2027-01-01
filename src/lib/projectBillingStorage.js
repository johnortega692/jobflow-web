import { parseProjectDataBlob } from "./jobInfo";
import { commitProjectUpdate } from "./projectActivity";
import { supabase } from "./supabase";
import { BILLING_DATA_KEY } from "../types/projectBilling";
/** Save billing blob into projects.data (shallow merge) + activity entry. */
export async function saveProjectBilling(projectId, billing, summary) {
    return commitProjectUpdate({
        projectId,
        mergeData: { [BILLING_DATA_KEY]: billing },
        activity: { action: "billing_saved", summary },
    });
}
/** Persist billing without writing project activity (manpower calendar edits). */
export async function saveProjectBillingQuiet(projectId, billing) {
    const { data: row, error: loadErr } = await supabase
        .from("projects")
        .select("data")
        .eq("id", projectId)
        .single();
    if (loadErr)
        return loadErr.message;
    const base = parseProjectDataBlob(row?.data);
    const { error: updateErr } = await supabase
        .from("projects")
        .update({ data: { ...base, [BILLING_DATA_KEY]: billing } })
        .eq("id", projectId);
    return updateErr?.message ?? null;
}
