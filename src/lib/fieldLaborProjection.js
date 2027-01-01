import { fieldViewRpcAuthArgs, loadFieldViewSession, noteFieldViewSessionFailure, } from "./fieldViewAuth";
import { supabase } from "./supabase";
import { defaultProjectBilling, normalizeManpowerCells, normalizeManpowerPhases, normalizeProjectBilling, } from "../types/projectBilling";
function num(value, fallback = 0) {
    const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    return Number.isFinite(n) ? n : fallback;
}
function parseLaborProjectionPayload(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const projectId = String(o.project_id ?? "").trim();
    if (!projectId)
        return null;
    const projectionHours = Math.max(0, num(o.projection_hours ?? o.total_hours, 0));
    // Whole hours only for Budget Maker display/compare (e.g. 15.7 → 15).
    const budgetHours = Math.max(0, Math.floor(num(o.budget_hours, 0)));
    const hoursDifference = budgetHours - projectionHours;
    return {
        projectId,
        jobNumber: String(o.job_number ?? "").trim(),
        jobName: String(o.job_name ?? "").trim(),
        startDate: String(o.start_date ?? "").trim(),
        endDate: String(o.end_date ?? "").trim(),
        weekCount: Math.max(1, Math.round(num(o.week_count, 8)) || 8),
        totalHours: projectionHours,
        projectionHours,
        budgetHours,
        hoursDifference,
        phases: normalizeManpowerPhases(o.phases),
        cells: normalizeManpowerCells(o.cells),
        gcSchedule: normalizeProjectBilling({ gcSchedule: o.gc_schedule }).gcSchedule,
    };
}
/** Build a billing blob for shared plan UI helpers from a Field plan payload. */
export function billingFromLaborProjection(plan) {
    const base = defaultProjectBilling();
    return {
        ...base,
        manpowerPhases: plan.phases,
        manpowerWeekCount: plan.weekCount,
        manpowerCells: plan.cells,
        gcSchedule: plan.gcSchedule,
    };
}
export function formatLaborHours(hours) {
    if (!Number.isFinite(hours) || hours === 0)
        return "0";
    return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}
/** Whole hours for Budget Maker card (drops decimals). */
export function formatBudgetMakerHours(hours) {
    if (!Number.isFinite(hours))
        return "0";
    return String(Math.max(0, Math.floor(hours)));
}
export async function listFieldLaborProjections() {
    const { data, error } = await supabase.rpc("field_view_list_labor_projections", fieldViewRpcAuthArgs(loadFieldViewSession()));
    if (error) {
        noteFieldViewSessionFailure(error.message);
        return { plans: [], error: error.message };
    }
    const rows = Array.isArray(data) ? data : [];
    const plans = rows
        .map(parseLaborProjectionPayload)
        .filter((p) => Boolean(p));
    return { plans, error: null };
}
export async function getFieldLaborProjection(projectId) {
    const { data, error } = await supabase.rpc("field_view_get_labor_projection", {
        p_project_id: projectId,
        ...fieldViewRpcAuthArgs(loadFieldViewSession()),
    });
    if (error) {
        noteFieldViewSessionFailure(error.message);
        return { plan: null, error: error.message };
    }
    return { plan: parseLaborProjectionPayload(data), error: null };
}
export async function saveFieldLaborProjectionCells(projectId, cells, userName = "Field view", gcSchedule) {
    const { data, error } = await supabase.rpc("field_view_save_labor_projection", {
        p_project_id: projectId,
        p_cells: cells,
        p_user_name: userName,
        p_gc_schedule: gcSchedule ?? null,
        ...fieldViewRpcAuthArgs(loadFieldViewSession()),
    });
    if (error) {
        noteFieldViewSessionFailure(error.message);
        return { plan: null, error: error.message };
    }
    return { plan: parseLaborProjectionPayload(data), error: null };
}
