import { fieldViewRpcAuthArgs, loadFieldViewSession, noteFieldViewSessionFailure } from "./fieldViewAuth";
import { supabase } from "./supabase";
const CODE_MESSAGE = {
    EVENT_DATE_REQUIRED: "That activity needs a date.",
    EVENT_DATE_PAST: "That date is more than about six months in the past for Upcoming.",
    EVENT_TOO_FAR: "That date is too far out to add to Upcoming.",
    EVENT_TITLE_REQUIRED: "Activity name is required.",
    EVENT_TITLE_TOO_LONG: "Activity name is too long.",
    EVENT_ALREADY_EXISTS: "Upcoming already has that activity on the new date.",
    WEEK_LABEL_TAKEN: "That week label is already used by another year.",
    PROJECT_NOT_FOUND: "Project was not found.",
};
function messageForCode(code) {
    const token = code.trim();
    return CODE_MESSAGE[token] ?? token;
}
export async function addUpcomingFromGcSchedule(projectId, items) {
    if (!items.length)
        return { added: 0, errors: [], error: null };
    const { data, error } = await supabase.rpc("jobflow_add_upcoming_from_gc", {
        p_project_id: projectId,
        p_items: items,
        ...fieldViewRpcAuthArgs(loadFieldViewSession()),
    });
    if (error) {
        noteFieldViewSessionFailure(error.message);
        return { added: 0, errors: [], error: messageForCode(error.message) };
    }
    const payload = (data ?? {});
    const errors = Array.isArray(payload.errors)
        ? payload.errors.map((row) => ({
            title: String(row.title ?? "").trim(),
            message: messageForCode(String(row.code ?? "")),
        }))
        : [];
    return { added: Number(payload.added ?? 0) || 0, errors, error: null };
}
export async function updateUpcomingFromGcSchedule(projectId, items) {
    if (!items.length)
        return { updatedIds: [], errors: [], error: null };
    const { data, error } = await supabase.rpc("jobflow_update_upcoming_from_gc", {
        p_project_id: projectId,
        p_items: items,
        ...fieldViewRpcAuthArgs(loadFieldViewSession()),
    });
    if (error) {
        noteFieldViewSessionFailure(error.message);
        return { updatedIds: [], errors: [], error: messageForCode(error.message) };
    }
    const payload = (data ?? {});
    const updatedIds = Array.isArray(payload.updated) ? payload.updated.map((id) => String(id)) : [];
    const errors = Array.isArray(payload.errors)
        ? payload.errors.map((row) => ({
            title: String(row.title ?? "").trim(),
            message: messageForCode(String(row.code ?? "")),
        }))
        : [];
    return { updatedIds, errors, error: null };
}
