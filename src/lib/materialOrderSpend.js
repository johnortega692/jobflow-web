import { supabase } from "./supabase";
export function formatMaterialDollars(value) {
    return value.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
}
/** Paint and sundry dollars ordered in Field Tools, including the company sales tax. */
export async function fetchMaterialOrderSpend(jobNumber) {
    const job = jobNumber.trim();
    if (!job)
        return null;
    const { data, error } = await supabase.rpc("jobflow_material_order_spend", {
        p_job_number: job,
    });
    if (error || !data || typeof data !== "object")
        return null;
    const result = data;
    if (!result.ok)
        return null;
    const budget = typeof result.budget === "number" ? result.budget : Number(result.budget);
    const ordered = typeof result.ordered === "number" ? result.ordered : Number(result.ordered);
    const taxPercent = typeof result.tax_percent === "number" ? result.tax_percent : Number(result.tax_percent);
    if (!Number.isFinite(budget) || !Number.isFinite(ordered))
        return null;
    const months = Array.isArray(result.months)
        ? result.months.flatMap((row) => {
            if (!row || typeof row !== "object")
                return [];
            const month = String(row.month ?? "");
            const amount = Number(row.amount);
            if (!/^\d{4}-\d{2}$/.test(month) || !Number.isFinite(amount) || amount === 0)
                return [];
            return [{ month, amount }];
        })
        : [];
    return { budget, ordered, taxPercent: Number.isFinite(taxPercent) ? taxPercent : 0, months };
}
