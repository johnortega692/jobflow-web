import { supabase } from "./supabase";
function positiveHours(value) {
    const amount = Number(value);
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
}
function hourRows(value) {
    if (!Array.isArray(value))
        return [];
    return value.flatMap((row) => {
        if (!row || typeof row !== "object")
            return [];
        const record = row;
        const name = String(record.name ?? "").trim();
        const days = Array.isArray(record.days)
            ? record.days.flatMap((day) => {
                if (!day || typeof day !== "object")
                    return [];
                const entry = day;
                const date = String(entry.date ?? "").slice(0, 10);
                const hours = positiveHours(entry.hours);
                const overtime = positiveHours(entry.overtime);
                const doubleTime = positiveHours(entry.double_time ?? entry.doubleTime);
                if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (hours <= 0 && overtime <= 0 && doubleTime <= 0))
                    return [];
                return [{ date, hours, overtime, doubleTime }];
            })
            : [];
        const hours = days.length ? days.reduce((sum, day) => sum + day.hours, 0) : positiveHours(record.hours);
        const overtime = days.length ? days.reduce((sum, day) => sum + day.overtime, 0) : positiveHours(record.overtime);
        const doubleTime = days.length ? days.reduce((sum, day) => sum + day.doubleTime, 0) : positiveHours(record.double_time ?? record.doubleTime);
        const weekStart = String(record.week_start ?? record.weekStart ?? "").slice(0, 10);
        if (!name || (hours <= 0 && overtime <= 0 && doubleTime <= 0))
            return [];
        return [{ name, hours, overtime, doubleTime, weekStart, days }];
    });
}
function dayBits(hours, overtime, doubleTime) {
    const parts = [];
    if (hours > 0)
        parts.push(String(hours));
    if (overtime > 0)
        parts.push(`OT ${overtime}`);
    if (doubleTime > 0)
        parts.push(`DT ${doubleTime}`);
    return parts.join(" ");
}
function shortDay(iso) {
    const [year, month, day] = iso.split("-").map(Number);
    if (!year || !month || !day)
        return iso;
    const date = new Date(year, month - 1, day);
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return `${names[date.getDay()]} ${month}/${day}`;
}
function hoursLabel(value) {
    return hourRows(value)
        .map((row) => {
        if (!row.days.length)
            return [row.name, dayBits(row.hours, row.overtime, row.doubleTime)].filter(Boolean).join(" ");
        const days = row.days.map((day) => `${shortDay(day.date)} ${dayBits(day.hours, day.overtime, day.doubleTime)}`.trim());
        const week = /^\d{4}-\d{2}-\d{2}$/.test(row.weekStart) ? `week of ${Number(row.weekStart.slice(5, 7))}/${Number(row.weekStart.slice(8, 10))}` : "";
        return `${row.name}${week ? ` ${week}` : ""}: ${days.join(", ")}`;
    })
        .join("; ");
}
function hoursTotal(value) {
    return hourRows(value).reduce((sum, row) => sum + row.hours + row.overtime + row.doubleTime, 0);
}
function premiumHours(record) {
    return positiveHours(record.premium ?? record.premium_only ?? record.premiumOnly);
}
/** People and hour totals from the tag's saved hours, including premium-only time. */
export function summarizeExtraWorkHours(value) {
    const names = new Set();
    let regular = 0;
    let overtime = 0;
    let doubleTime = 0;
    let premium = 0;
    if (!Array.isArray(value))
        return { people: 0, regular, overtime, doubleTime, premium };
    for (const row of value) {
        if (!row || typeof row !== "object")
            continue;
        const record = row;
        const name = String(record.name ?? "").trim();
        const days = Array.isArray(record.days) ? record.days : [];
        let hours = 0;
        let ot = 0;
        let dt = 0;
        let prem = 0;
        let countedDays = 0;
        for (const day of days) {
            if (!day || typeof day !== "object")
                continue;
            const entry = day;
            const date = String(entry.date ?? "").slice(0, 10);
            const dayHours = positiveHours(entry.hours);
            const dayOt = positiveHours(entry.overtime);
            const dayDt = positiveHours(entry.double_time ?? entry.doubleTime);
            const dayPrem = premiumHours(entry);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (dayHours <= 0 && dayOt <= 0 && dayDt <= 0 && dayPrem <= 0))
                continue;
            countedDays += 1;
            hours += dayHours;
            ot += dayOt;
            dt += dayDt;
            prem += dayPrem;
        }
        if (!countedDays) {
            hours = positiveHours(record.hours);
            ot = positiveHours(record.overtime);
            dt = positiveHours(record.double_time ?? record.doubleTime);
            prem = premiumHours(record);
        }
        if (!name || (hours <= 0 && ot <= 0 && dt <= 0 && prem <= 0))
            continue;
        names.add(name.toLowerCase());
        regular += hours;
        overtime += ot;
        doubleTime += dt;
        premium += prem;
    }
    return { people: names.size, regular, overtime, doubleTime, premium };
}
function materialLines(value) {
    if (!Array.isArray(value))
        return [];
    return value.flatMap((row) => {
        if (!row || typeof row !== "object")
            return [];
        const record = row;
        const name = String(record.name ?? "").trim();
        const quantity = String(record.quantity ?? "").trim();
        const source = record.source === "paint" ? "Paint" : record.source === "sundry" ? "Sundries" : "";
        const category = String(record.category ?? "").trim();
        const kind = source && category ? `${source} · ${category}` : source;
        if (!name)
            return [];
        return [{ name: kind ? `${kind} · ${name}` : name, quantity }];
    });
}
function moneyAmount(value) {
    if (value == null || value === "")
        return null;
    const amount = Number(value);
    return Number.isFinite(amount) ? amount : null;
}
function materialsLabel(value) {
    if (!Array.isArray(value))
        return "";
    return value
        .flatMap((row) => {
        if (!row || typeof row !== "object")
            return [];
        const record = row;
        const name = String(record.name ?? "").trim();
        const quantity = String(record.quantity ?? "").trim();
        const source = record.source === "paint" ? "Paint" : record.source === "sundry" ? "Sundries" : "";
        const category = String(record.category ?? "").trim();
        const kind = source && category ? `${source} · ${category}` : source;
        if (!name)
            return [];
        const label = kind ? `${kind} · ${name}` : name;
        return [quantity ? `${label} (${quantity})` : label];
    })
        .join(", ");
}
export async function loadExtraWorkTags(projectId) {
    const { data, error } = await supabase.rpc("list_extra_work_tags_for_jobflow", {
        p_project_id: projectId,
    });
    if (error)
        return { tags: [], error: error.message };
    const tags = (Array.isArray(data) ? data : []).map((row) => {
        const record = row;
        return {
            id: String(record.id ?? ""),
            tagNumber: String(record.tag_number ?? ""),
            tagDate: String(record.tag_date ?? "").slice(0, 10),
            area: String(record.area ?? ""),
            description: String(record.description ?? ""),
            hoursLabel: hoursLabel(record.hours),
            materialsLabel: materialsLabel(record.materials),
            submittedByName: String(record.submitted_by_name ?? "").trim() || "Field user",
            status: String(record.status ?? "draft"),
            signerName: String(record.signer_name ?? "").trim(),
            signerCompany: String(record.signer_company ?? "").trim(),
            signaturePng: String(record.signature_png ?? ""),
            refusedNote: String(record.refused_note ?? "").trim(),
            hoursTotal: hoursTotal(record.hours),
            laborAmount: moneyAmount(record.labor_amount),
            materialAmount: moneyAmount(record.material_amount),
            pdfPath: String(record.pdf_storage_path ?? "").trim(),
            pdfFilename: String(record.pdf_filename ?? "").trim(),
            photos: Array.isArray(record.photos)
                ? record.photos.flatMap((photo) => {
                    if (!photo || typeof photo !== "object")
                        return [];
                    const jpeg = String(photo.image_jpeg ?? "").trim();
                    return jpeg ? [jpeg] : [];
                })
                : [],
            updatedAt: String(record.updated_at ?? ""),
            signedAt: String(record.signed_at ?? ""),
            hoursSummary: summarizeExtraWorkHours(record.hours),
            materialLines: materialLines(record.materials),
        };
    });
    return { tags, error: null };
}
export async function allocateEwoNumber(projectId, paperNumbers, fallback) {
    const { data, error } = await supabase.rpc("next_ewo_number", {
        p_project_id: projectId,
    });
    const payload = data;
    if (!error && typeof payload === "string" && payload.trim())
        return payload.trim();
    return fallback(paperNumbers);
}
export async function saveExtraWorkTagPrice(id, labor, material) {
    const { data, error } = await supabase.rpc("jobflow_set_extra_work_tag_price", {
        p_id: id,
        p_labor: labor,
        p_material: material,
    });
    if (error)
        return error.message;
    const payload = data;
    if (!payload?.ok)
        return payload?.error || "Could not save the price.";
    return null;
}
const EXTRA_WORK_PDF_BUCKET = "extra-work-tag-pdfs";
/** Removes the tag, its signature links, and its saved PDF. */
export async function deleteExtraWorkTag(id) {
    const { data, error } = await supabase.rpc("jobflow_delete_extra_work_tag", { p_id: id });
    if (error)
        return error.message;
    const payload = data;
    if (!payload?.ok)
        return payload?.error || "Could not delete the tag.";
    const pdfPath = String(payload.pdf_storage_path ?? "").trim();
    if (pdfPath)
        await supabase.storage.from(EXTRA_WORK_PDF_BUCKET).remove([pdfPath]);
    return null;
}
export async function openExtraWorkTagPdf(path, filename, download) {
    const { data, error } = await supabase.storage.from(EXTRA_WORK_PDF_BUCKET).createSignedUrl(path, 60 * 10, download ? { download: filename || true } : undefined);
    if (error || !data?.signedUrl)
        throw new Error(error?.message || "Could not open the PDF.");
    window.open(data.signedUrl, "_blank", "noopener");
}
