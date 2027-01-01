import { supabase } from "./supabase";
function payloadError(data, fallback) {
    const row = (data ?? {});
    if (row.ok === false)
        return row.error || fallback;
    return null;
}
export function previewPoNumber(jobCode, nextSeq, digits) {
    const width = Math.min(6, Math.max(1, digits || 3));
    return `${jobCode}-${String(nextSeq).padStart(width, "0")}`;
}
export async function getPoSequence(jobCode) {
    const { data, error } = await supabase.rpc("jobflow_get_po_sequence", {
        p_job_code: jobCode,
    });
    if (error)
        throw new Error(error.message);
    const failed = payloadError(data, "Could not load the PO sequence.");
    if (failed)
        throw new Error(failed);
    const row = data;
    return {
        jobCode: String(row.job_code ?? jobCode),
        highestIssued: Number(row.highest_issued) || 0,
        nextSeq: Number(row.next_seq) || 1,
        hasOverride: Boolean(row.has_override),
        digits: Number(row.digits) || 3,
        nextPo: String(row.next_po ?? ""),
    };
}
export async function setPoSequence(jobCode, nextSeq) {
    const { data, error } = await supabase.rpc("jobflow_set_po_sequence", {
        p_job_code: jobCode,
        p_next_seq: nextSeq,
    });
    if (error)
        throw new Error(error.message);
    const failed = payloadError(data, "Could not save the PO sequence.");
    if (failed)
        throw new Error(failed);
}
export async function clearPoSequence(jobCode) {
    const { data, error } = await supabase.rpc("jobflow_clear_po_sequence", {
        p_job_code: jobCode,
    });
    if (error)
        throw new Error(error.message);
    const failed = payloadError(data, "Could not reset the PO sequence.");
    if (failed)
        throw new Error(failed);
}
