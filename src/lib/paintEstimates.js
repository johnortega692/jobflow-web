import { supabase } from "./supabase";
import { parseSheenSelection } from "./paintCatalog";
import { isStandalonePrimerBrushout, paintItemToBrushoutDraft, } from "./approvedBrushouts";
/** Not in the generated Database types yet. */
function estimatesTable() {
    return supabase.from("project_paint_estimates");
}
function fold(value) {
    return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}
export function paintEstimateKey(product, sheen) {
    return `${fold(product)}|${fold(sheen)}`;
}
function formatGallons(value) {
    if (!Number.isFinite(value))
        return "";
    return Number.isInteger(value) ? String(value) : String(Math.round(value * 100) / 100);
}
export function gallonsLabel(value) {
    return `${formatGallons(value)} gal`;
}
export function parseEstimateGallons(text) {
    const trimmed = text.trim();
    if (!trimmed)
        return null;
    const value = Number(trimmed);
    return Number.isFinite(value) && value >= 0 ? value : null;
}
/** Blank is zero. Any other finite number is kept, including a negative correction. */
export function parseAdjustmentGallons(text) {
    const trimmed = text.trim();
    if (!trimmed)
        return 0;
    const value = Number(trimmed);
    return Number.isFinite(value) ? value : null;
}
function formatAdjustment(value) {
    if (!Number.isFinite(value) || value === 0)
        return "";
    return formatGallons(value);
}
/** One row per product and sheen on the brush-outs, then their primers. */
function brushoutEstimateTargets(rows) {
    const finishes = [];
    const primers = [];
    const seen = new Set();
    for (const row of rows) {
        if (isStandalonePrimerBrushout(row))
            continue;
        const product = row.product.trim();
        if (!product)
            continue;
        const sheens = parseSheenSelection(row.sheen);
        for (const sheen of sheens.length ? sheens : [""]) {
            const key = paintEstimateKey(product, sheen);
            if (seen.has(key))
                continue;
            seen.add(key);
            finishes.push({ key, product, sheen, role: "finish" });
        }
    }
    for (const row of rows) {
        if (row.self_priming)
            continue;
        const primer = row.primer_name?.trim() ?? "";
        if (!primer)
            continue;
        const key = paintEstimateKey(primer, "");
        if (seen.has(key))
            continue;
        seen.add(key);
        primers.push({ key, product: primer, sheen: "", role: "primer" });
    }
    return [...finishes, ...primers];
}
/** Unique products, sheens, and primers from paint lines, skipping ones already on the estimate. */
export function estimateDraftsFromPaintItems(items, products, paintVendor, taken) {
    const drafts = items.map((item, index) => paintItemToBrushoutDraft(item, index, paintVendor, products));
    return brushoutEstimateTargets(drafts)
        .filter((target) => target.product.trim() && !taken.has(target.key))
        .map((target) => ({
        ...target,
        gallons: "",
        notes: "",
        adjustment: "",
        orderedGallons: 0,
        offList: true,
    }));
}
/** Brush-out products with any saved gallons. Saved rows no longer on the list stay so nothing is lost. */
export function mergePaintEstimates(brushoutRows, saved) {
    const savedByKey = new Map(saved.map((row) => [paintEstimateKey(row.product, row.sheen), row]));
    const targets = brushoutEstimateTargets(brushoutRows);
    const out = targets.map((target) => {
        const match = savedByKey.get(target.key);
        savedByKey.delete(target.key);
        return {
            ...target,
            gallons: match ? formatGallons(Number(match.estimated_gallons)) : "",
            notes: match?.notes ?? "",
            adjustment: match ? formatAdjustment(Number(match.adjustment_gallons) || 0) : "",
            orderedGallons: match ? Number(match.ordered_gallons) || 0 : 0,
            offList: false,
        };
    });
    for (const row of savedByKey.values()) {
        out.push({
            key: paintEstimateKey(row.product, row.sheen),
            product: row.product,
            sheen: row.sheen,
            role: "custom",
            gallons: formatGallons(Number(row.estimated_gallons)),
            notes: row.notes ?? "",
            adjustment: formatAdjustment(Number(row.adjustment_gallons) || 0),
            orderedGallons: Number(row.ordered_gallons) || 0,
            offList: true,
        });
    }
    return out;
}
export async function loadPaintEstimates(projectId, jobNumber) {
    const { data, error } = await estimatesTable()
        .select("id, product, sheen, estimated_gallons, notes, adjustment_gallons")
        .eq("project_id", projectId);
    if (error)
        throw new Error(error.message);
    const rows = (data ?? []);
    const ordered = new Map();
    if (jobNumber.trim()) {
        const { data: progress, error: progressError } = await supabase.rpc("job_paint_estimate_progress", { p_job_number: jobNumber.trim() });
        if (progressError)
            throw new Error(progressError.message);
        for (const item of (Array.isArray(progress) ? progress : [])) {
            const appOrdered = item.app_ordered_gallons != null && item.app_ordered_gallons !== ""
                ? Number(item.app_ordered_gallons)
                : Number(item.ordered_gallons) || 0;
            ordered.set(item.id, Number.isFinite(appOrdered) ? appOrdered : 0);
        }
    }
    return rows.map((row) => ({ ...row, ordered_gallons: ordered.get(row.id) ?? 0 }));
}
/** Last-min receipts on the job with no paint lines. Their gallons are not in ordered. */
export async function loadLastMinUncounted(jobNumber) {
    if (!jobNumber.trim())
        return { count: 0, amount: 0 };
    const { data, error } = await supabase.rpc("job_last_min_uncounted", { p_job_number: jobNumber.trim() });
    if (error)
        throw new Error(error.message);
    const result = (data ?? {});
    return { count: Number(result.count) || 0, amount: Number(result.amount) || 0 };
}
export function lastMinUncountedLabel(value, jobNumber) {
    if (!value.count)
        return "";
    const amount = `$${value.amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const job = jobNumber.trim() ? ` on job ${jobNumber.trim()}` : "";
    return value.count === 1
        ? `1 last-min receipt${job} (${amount}) has no gallons and isn't counted in Ordered.`
        : `${value.count} last-min receipts${job} (${amount}) have no gallons and aren't counted in Ordered.`;
}
function readLastMinPaintLines(payload) {
    const lists = payload?.lists;
    if (!lists || typeof lists !== "object" || Array.isArray(lists))
        return [];
    const paint = lists.paint;
    if (!Array.isArray(paint))
        return [];
    const out = [];
    for (const item of paint) {
        if (!item || typeof item !== "object")
            continue;
        const row = item;
        const product = String(row.name ?? "").trim();
        if (!product)
            continue;
        const sheen = String(row.detail ?? "").trim();
        const quantity = String(row.quantity ?? "");
        const match = quantity.match(/([0-9]+(?:\.[0-9]+)?)/);
        if (!match)
            continue;
        let gallons = Number(match[1]);
        if (/qt|quart/i.test(quantity))
            gallons *= 0.25;
        if (!(gallons > 0))
            continue;
        out.push({ product, sheen, gallons });
    }
    return out;
}
/** True when a Last-Min payload already has paint gallons for the estimate. */
export function lastMinOrderHasPaint(payload) {
    return readLastMinPaintLines(payload).length > 0;
}
/** Gallons already stored on the receipt, keyed like the estimate rows. */
export function lastMinPaintGallons(payload) {
    const out = {};
    for (const line of readLastMinPaintLines(payload)) {
        out[paintEstimateKey(line.product, line.sheen)] = formatGallons(line.gallons);
    }
    return out;
}
/** Approved brush-out products, then estimate products and any gallons already on the receipt. */
export function lastMinPaintFormRows(brushouts, estimateNames, payload) {
    const rows = brushoutEstimateTargets(brushouts.filter((row) => row.approved)).map((row) => ({
        key: row.key,
        product: row.product,
        sheen: row.sheen,
        primer: row.role === "primer",
    }));
    const seen = new Set(rows.map((row) => row.key));
    const extras = [
        ...estimateNames.map((name) => ({ product: name.product, sheen: name.sheen })),
        ...readLastMinPaintLines(payload).map((line) => ({ product: line.product, sheen: line.sheen })),
    ];
    for (const extra of extras) {
        const product = extra.product.trim();
        if (!product)
            continue;
        const sheen = extra.sheen.trim();
        const key = paintEstimateKey(product, sheen);
        if (seen.has(key))
            continue;
        seen.add(key);
        rows.push({ key, product, sheen, primer: false });
    }
    return rows;
}
export async function listPaintEstimateNames(projectId) {
    const { data, error } = await estimatesTable().select("product, sheen").eq("project_id", projectId);
    if (error)
        throw new Error(error.message);
    return (data ?? []);
}
/** Blank is skipped. Any other value must be a positive number of gallons. */
export function parseLastMinPaintGallons(text) {
    const trimmed = text.trim();
    if (!trimmed)
        return null;
    const value = Number(trimmed);
    if (!Number.isFinite(value) || value <= 0 || value > 9999)
        return null;
    return Math.round(value * 100) / 100;
}
export async function saveLastMinPaint(orderId, lines) {
    const { data, error } = await supabase.rpc("jobflow_set_last_min_paint", { p_order_id: orderId, p_lines: lines });
    if (error)
        throw new Error(error.message);
    const result = (data ?? {});
    if (!result.ok)
        throw new Error(result.error ?? "Could not save paint.");
    return Array.isArray(result.lines) ? result.lines : [];
}
/** Rows with gallons or a note are kept. Everything else for this project is cleared. */
export async function savePaintEstimates(projectId, jobNumber, rows, updatedByName) {
    const now = new Date().toISOString();
    const keep = new Map();
    for (const row of rows) {
        const gallons = parseEstimateGallons(row.gallons);
        const adjustment = parseAdjustmentGallons(row.adjustment);
        if (!row.product.trim() || (gallons === null && !row.notes.trim() && !adjustment))
            continue;
        keep.set(paintEstimateKey(row.product, row.sheen), row);
    }
    const { error: deleteError } = await estimatesTable()
        .delete()
        .eq("project_id", projectId);
    if (deleteError)
        throw new Error(deleteError.message);
    if (!keep.size)
        return;
    const payload = [...keep.values()].map((row) => ({
        project_id: projectId,
        job_number: jobNumber.trim(),
        product: row.product.trim(),
        sheen: row.sheen.trim(),
        estimated_gallons: parseEstimateGallons(row.gallons) ?? 0,
        adjustment_gallons: parseAdjustmentGallons(row.adjustment) ?? 0,
        notes: row.notes.trim(),
        updated_by_name: updatedByName.trim(),
        updated_at: now,
    }));
    const { error: insertError } = await estimatesTable().insert(payload);
    if (insertError)
        throw new Error(insertError.message);
}
