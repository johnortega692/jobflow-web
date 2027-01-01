import { supabase } from "./supabase.js";
import { blankMeetingContent, localMeetingDate, normalizeMeetingContent, } from "./paintMeeting.js";
const MEETING_COLUMNS = "id, title, meeting_on, content, updated_at, locked";
function toRecord(row) {
    const content = normalizeMeetingContent(row.content, row.meeting_on ?? "");
    return {
        ...content,
        title: content.title || row.title,
        meetingDate: content.meetingDate || row.meeting_on || "",
        id: row.id,
        updatedAt: row.updated_at,
        locked: row.locked === true,
    };
}
export async function listPaintMeetings() {
    const { data, error } = await supabase
        .from("paint_meetings")
        .select(MEETING_COLUMNS)
        .order("meeting_on", { ascending: false, nullsFirst: false })
        .order("updated_at", { ascending: false });
    if (error)
        throw new Error(error.message);
    return (data ?? []).map(toRecord);
}
export async function getPaintMeeting(id) {
    const { data, error } = await supabase
        .from("paint_meetings")
        .select(MEETING_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error)
        throw new Error(error.message);
    return data ? toRecord(data) : null;
}
export async function createPaintMeeting(content) {
    const next = content ?? blankMeetingContent(localMeetingDate());
    const { data: userData } = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from("paint_meetings")
        .insert({
        title: next.title.trim() || "Meeting Agenda",
        meeting_on: next.meetingDate || null,
        content: next,
        created_by: userData.user?.id ?? null,
    })
        .select(MEETING_COLUMNS)
        .single();
    if (error)
        throw new Error(error.message);
    return toRecord(data);
}
export async function savePaintMeeting(id, content, options) {
    const { data, error } = await supabase
        .from("paint_meetings")
        .update({
        title: content.title.trim() || "Meeting Agenda",
        meeting_on: content.meetingDate || null,
        content: content,
        ...(options?.lock ? { locked: true } : {}),
    })
        .eq("id", id)
        .select(MEETING_COLUMNS)
        .single();
    if (error)
        throw new Error(error.message);
    return toRecord(data);
}
export async function unlockPaintMeeting(id) {
    const { data, error } = await supabase
        .from("paint_meetings")
        .update({ locked: false })
        .eq("id", id)
        .select(MEETING_COLUMNS)
        .single();
    if (error)
        throw new Error(error.message);
    return toRecord(data);
}
export async function deletePaintMeeting(id) {
    const { error } = await supabase.from("paint_meetings").delete().eq("id", id);
    if (error)
        throw new Error(error.message);
}
