import { supabase } from "./supabase";
export async function pushBudgetHoursToManpower(projectId, budgetedHours, includeSupervision = false, contract = "paint") {
    const { data, error } = await supabase.rpc("push_budget_hours_to_manpower", {
        p_project_id: projectId,
        p_budgeted_hours: budgetedHours,
        p_include_supervision: includeSupervision,
        p_contract: contract,
    });
    if (error)
        return { data: null, error: error.message };
    const row = data;
    if (!row?.pushed_at) {
        return { data: null, error: "Push succeeded but no confirmation was returned." };
    }
    return { data: row, error: null };
}
