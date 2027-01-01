import { supabase } from "./supabase";
export async function loadToolboxTalks(projectId) {
    const { data, error } = await supabase.rpc("list_tailgate_meetings_for_jobflow", {
        p_project_id: projectId,
    });
    if (error)
        return { talks: [], error: error.message };
    const talks = (data ?? []).map((row) => ({
        id: row.id,
        title: row.title.trim() || "Toolbox talk",
        submittedByName: row.submitted_by_name.trim() || "Field user",
        completedAt: row.completed_at,
        attendeeCount: Number.isFinite(row.attendee_count) ? row.attendee_count : 0,
        notes: row.notes.trim(),
    }));
    return { talks, error: null };
}
