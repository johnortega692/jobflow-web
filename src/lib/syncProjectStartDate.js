import { supabase } from "./supabase.js";
export async function syncProjectStartDateToManpower(projectId) {
    const { error } = await supabase.rpc("sync_project_start_date_to_manpower", {
        p_project_id: projectId,
    });
    if (error)
        throw new Error(error.message);
}
