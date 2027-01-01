import { logProjectActivityEvent } from "./projectActivity.js";
import { supabase } from "./supabase.js";
export async function fetchProjectIsDone(projectId) {
    const { data, error } = await supabase.rpc("project_is_done", {
        p_project_id: projectId,
    });
    if (error)
        return { isDone: false, error: error.message };
    return { isDone: Boolean(data), error: null };
}
export async function listDoneProjectIds() {
    const { data, error } = await supabase.rpc("list_done_project_ids");
    if (error)
        return { ids: [], error: error.message };
    const raw = data;
    const ids = Array.isArray(raw) ? raw.map((id) => String(id)) : [];
    return { ids, error: null };
}
export async function setProjectDone(projectId, done, jobLabel) {
    const { error } = await supabase.rpc("admin_set_project_done", {
        p_project_id: projectId,
        p_done: done,
    });
    if (error)
        return error.message;
    const label = jobLabel.trim() || "project";
    await logProjectActivityEvent({
        projectId,
        action: done ? "project_marked_done" : "project_reopened",
        summary: done ? `Marked completed — ${label}` : `Reopened — ${label}`,
    });
    return null;
}
