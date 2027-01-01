import { gcCompanyName } from "./gcCompanyName";
import { supabase } from "./supabase";
function recordStatus(value) {
    return value === "saved" ? "saved" : "submitted";
}
export async function loadSafetyInspections(projectId) {
    const { data, error } = await supabase.rpc("list_safety_inspections_for_jobflow", {
        p_project_id: projectId,
    });
    if (error)
        return { records: [], error: error.message };
    const records = (data ?? []).map((row) => ({
        id: row.id,
        weekEnding: row.week_ending,
        inspectorName: row.inspector_name.trim(),
        inspectionDate: row.inspection_date ?? "",
        submittedByName: row.submitted_by_name.trim() || "Field user",
        completedAt: row.completed_at,
        otherConcerns: row.other_concerns.trim(),
        accidentAttached: row.accident_attached,
        okCount: row.ok_count,
        attentionCount: row.attention_count,
        naCount: row.na_count,
        items: Array.isArray(row.items) ? row.items : [],
        status: recordStatus(row.status),
        updatedAt: row.updated_at || row.completed_at,
        pdfPath: (row.pdf_storage_path ?? "").trim(),
        pdfFilename: (row.pdf_filename ?? "").trim(),
    }));
    return { records, error: null };
}
export async function loadFieldReports(projectId) {
    const { data, error } = await supabase.rpc("list_field_reports_for_jobflow", {
        p_project_id: projectId,
    });
    if (error)
        return { records: [], error: error.message };
    const records = (data ?? []).map((row) => ({
        id: row.id,
        reportDate: row.report_date,
        superintendent: row.superintendent.trim(),
        contractor: gcCompanyName(row.contractor),
        location: row.location.trim(),
        weather: {
            conditions: row.weather?.conditions ?? "",
            temp: row.weather?.temp ?? "",
            wind: row.weather?.wind ?? "",
            precipitation: row.weather?.precipitation ?? "",
        },
        manpower: Array.isArray(row.manpower) ? row.manpower : [],
        materials: row.materials.trim(),
        workPerformed: row.work_performed.trim(),
        delays: row.delays ?? [],
        delayNotes: row.delay_notes.trim(),
        toolboxTalk: row.toolbox_talk.trim(),
        incidents: row.incidents.trim(),
        ppeHousekeeping: row.ppe_housekeeping.trim(),
        safetyNotes: row.safety_notes.trim(),
        reportedBy: row.reported_by.trim(),
        reporterTitle: row.reporter_title.trim(),
        signDate: row.sign_date ?? "",
        photos: [],
        submittedByName: row.submitted_by_name.trim() || "Field user",
        completedAt: row.completed_at,
        status: recordStatus(row.status),
        updatedAt: row.updated_at || row.completed_at,
        pdfPath: (row.pdf_storage_path ?? "").trim(),
        pdfFilename: (row.pdf_filename ?? "").trim(),
    }));
    return { records, error: null };
}
const SAFETY_PDF_BUCKET = "safety-record-pdfs";
export async function openSafetyRecordPdf(path, filename, download) {
    const { data, error } = await supabase.storage.from(SAFETY_PDF_BUCKET).createSignedUrl(path, 60 * 10, download ? { download: filename || true } : undefined);
    if (error || !data?.signedUrl)
        throw new Error(error?.message || "Could not open the PDF.");
    window.open(data.signedUrl, "_blank", "noopener");
}
export function formatRecordDay(value) {
    if (!value)
        return "—";
    const date = new Date(`${value.slice(0, 10)}T12:00:00`);
    if (Number.isNaN(date.getTime()))
        return value;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
export function yesNoLabel(value) {
    if (value === "yes")
        return "Yes";
    if (value === "no")
        return "No";
    if (value === "na")
        return "N/A";
    return "—";
}
