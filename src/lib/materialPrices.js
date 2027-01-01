import { supabase } from "./supabase";
function asRecord(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return {};
    const out = {};
    for (const [key, raw] of Object.entries(value)) {
        const n = typeof raw === "number" ? raw : Number(raw);
        if (key.trim() && Number.isFinite(n))
            out[key] = n;
    }
    return out;
}
function asStringList(value) {
    if (!Array.isArray(value))
        return [];
    return value.map((item) => (typeof item === "string" ? item.trim() : "")).filter(Boolean);
}
export function moneyInput(value) {
    if (value == null || !Number.isFinite(value))
        return "";
    return String(value);
}
export function draftFromItem(item) {
    const sheenCosts = {};
    for (const sheen of item.sheens)
        sheenCosts[sheen] = moneyInput(item.sheenCosts[sheen]);
    for (const [sheen, price] of Object.entries(item.sheenCosts)) {
        if (!(sheen in sheenCosts))
            sheenCosts[sheen] = moneyInput(price);
    }
    return { unitCost: moneyInput(item.unitCost), sheenCosts, productId: item.productId };
}
/** Blank clears the price. Undefined means the text is not a price. */
/** Blank is not a tax rate. 0 turns tax off. Above 25 is rejected. */
export function parseTaxPercent(raw) {
    const text = raw.trim().replace(/%$/, "");
    if (!/^\d+(\.\d{1,2})?$/.test(text))
        return null;
    const n = Math.round(Number(text) * 100) / 100;
    if (!Number.isFinite(n) || n < 0 || n > 25)
        return null;
    return n;
}
export function parsePriceInput(raw) {
    const text = raw.trim().replace(/^\$/, "").replace(/,/g, "");
    if (!text)
        return null;
    if (!/^\d+(\.\d{1,2})?$/.test(text))
        return undefined;
    return Math.round(Number(text) * 100) / 100;
}
export function parsePricePaste(text) {
    const rows = [];
    for (const raw of text.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || /^(product|sku|item|name)\b/i.test(line))
            continue;
        const parts = line.split(/\t|,|\s{2,}/).map((part) => part.trim()).filter(Boolean);
        const cells = parts.length >= 2 ? parts : line.split(/\s+/);
        if (cells.length < 2)
            continue;
        const price = cells[cells.length - 1]?.replace(/^\$/, "") ?? "";
        const productId = cells.slice(0, -1).join(" ").trim();
        if (!productId || !/^\d+(\.\d{1,2})?$/.test(price))
            continue;
        rows.push({ productId, price });
    }
    return rows;
}
function itemFromRow(row) {
    if (!row || typeof row !== "object")
        return null;
    const item = row;
    const section = item.section === "paint_product" ? "paint_product" : item.section === "sundry" ? "sundry" : null;
    const id = typeof item.id === "string" ? item.id : "";
    const name = typeof item.name === "string" ? item.name : "";
    if (!section || !id || !name)
        return null;
    const unit = item.unit_cost == null || item.unit_cost === "" ? null : Number(item.unit_cost);
    return {
        id,
        section,
        category: typeof item.category === "string" ? item.category : "",
        name,
        productId: typeof item.product_id === "string" ? item.product_id : "",
        akas: asStringList(item.akas),
        nickname: typeof item.nickname === "string" ? item.nickname : "",
        unitCost: unit != null && Number.isFinite(unit) ? unit : null,
        sheenCosts: asRecord(item.sheen_costs),
        sheens: asStringList(item.sheens),
        vendorNames: asStringList(item.vendor_names),
    };
}
export async function listSundryCategories() {
    const { data, error } = await supabase.rpc("jobflow_admin_list_sundry_categories");
    if (error)
        throw new Error(error.message);
    const result = data;
    if (!result?.ok || !Array.isArray(result.categories)) {
        throw new Error(result?.error || "Could not load sundry categories.");
    }
    return result.categories.filter((name) => typeof name === "string" && name.trim().length > 0);
}
export async function listMaterialPrices() {
    const { data, error } = await supabase.rpc("jobflow_admin_list_material_prices");
    if (error)
        throw new Error(error.message);
    const result = data;
    if (!result?.ok || !Array.isArray(result.items)) {
        throw new Error(result?.error || "Could not load material prices.");
    }
    return result.items.flatMap((row) => {
        const item = itemFromRow(row);
        return item ? [item] : [];
    });
}
export async function listSundryPhotos(query, after) {
    const { data, error } = await supabase.rpc("jobflow_admin_list_sundry_photos", {
        p_query: query,
        p_after: after,
        p_limit: 20,
    });
    if (error)
        throw new Error(error.message);
    const result = data;
    if (!result?.ok || !Array.isArray(result.photos)) {
        throw new Error(result?.error || "Could not load the photo library.");
    }
    const photos = result.photos.flatMap((row) => {
        if (!row || typeof row !== "object")
            return [];
        const photo = row;
        const id = typeof photo.id === "string" ? photo.id : "";
        const imageUrl = typeof photo.image_url === "string" ? photo.image_url : "";
        const name = typeof photo.name === "string" ? photo.name.trim() : "";
        return id && imageUrl.startsWith("data:image/") ? [{ id, name: name || "Photo", imageUrl }] : [];
    });
    return { photos, next: typeof result.next === "string" ? result.next : null };
}
export async function addMaterialPriceItem(input) {
    const payload = {
        section: input.section,
        name: input.name.trim(),
        category: input.category.trim(),
        product_id: input.productId.trim(),
        vendor_name: input.vendorName.trim(),
    };
    const price = input.unitCost.trim().replace(/^\$/, "");
    if (input.section === "sundry" && price)
        payload.unit_cost = price;
    if (input.section === "sundry" && input.imageUrl?.trim())
        payload.image_url = input.imageUrl.trim();
    const { data, error } = await supabase.rpc("jobflow_admin_add_material_item", {
        p_item: payload,
    });
    if (error)
        throw new Error(error.message);
    const result = data;
    const item = result?.ok ? itemFromRow(result.item) : null;
    if (!item)
        throw new Error(result?.error || "Could not add that item.");
    return item;
}
export async function saveMaterialAkas(id, akas) {
    const { data, error } = await supabase.rpc("jobflow_admin_set_material_akas", {
        p_id: id,
        p_akas: akas,
    });
    if (error)
        throw new Error(error.message);
    const result = data;
    if (!result?.ok)
        throw new Error(result?.error || "Could not save those AKAs.");
    return asStringList(result.akas);
}
export async function saveMaterialPrices(rows) {
    const payload = rows.map((row) => {
        const price = row.section === "paint_product"
            ? { id: row.id, sheen_costs: row.sheenCosts, product_id: row.productId }
            : { id: row.id, unit_cost: row.unitCost, product_id: row.productId };
        return row.name == null ? price : { ...price, name: row.name };
    });
    const { data, error } = await supabase.rpc("jobflow_admin_save_material_prices", {
        p_rows: payload,
    });
    if (error)
        throw new Error(error.message);
    const result = data;
    if (!result?.ok)
        throw new Error(result?.error || "Could not save material prices.");
    return result.updated ?? rows.length;
}
function taxFromResult(result) {
    const n = typeof result?.tax_percent === "number" ? result.tax_percent : Number(result?.tax_percent);
    return Number.isFinite(n) ? n : 10.25;
}
export async function getMaterialTax() {
    const { data, error } = await supabase.rpc("jobflow_admin_material_tax", {});
    if (error)
        throw new Error(error.message);
    const result = data;
    if (!result?.ok)
        throw new Error(result?.error || "Could not load the sales tax.");
    return taxFromResult(result);
}
export async function saveMaterialTax(taxPercent) {
    const { data, error } = await supabase.rpc("jobflow_admin_material_tax", {
        p_tax_percent: taxPercent,
    });
    if (error)
        throw new Error(error.message);
    const result = data;
    if (!result?.ok)
        throw new Error(result?.error || "Could not save the sales tax.");
    return taxFromResult(result);
}
