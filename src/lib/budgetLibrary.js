import * as XLSX from "xlsx";
import { loadEffectiveUserSettings, loadOrgSettingsBlob, removeOrgSettingsKeys, saveOrgSettingsPatch, savePersonalUserSettingsPatch, } from "./orgSettings.js";
import { ORG_SETTINGS_KEYS, pickPersonalSettingsPatch } from "./orgSettingsKeys.js";
import { supabase } from "./supabase.js";
import { fmtCell, bucketDisplay, buildSummaryRows, costCodeNumberOnly, normalizeLibrary, } from "./budgetMakerCore.js";
import { defaultBudgetLibrary } from "../types/budgetMaker.js";
function exportFilename(stem, extension, jobName = "") {
    const ext = extension.replace(/^\./, "");
    const job = jobName.trim().replace(/[<>:"/\\|?*]+/g, "").replace(/\s+/g, "_");
    return job ? `${job}-${stem}.${ext}` : `${stem}.${ext}`;
}
export const BUDGET_LIBRARY_KEY = "budget_library";
const LIB_KEY = BUDGET_LIBRARY_KEY;
const ORG_KEY_SET = new Set(ORG_SETTINGS_KEYS);
function libraryHasContent(lib) {
    return Boolean(lib.cost_codes.length ||
        lib.cost_classes.length ||
        lib.bucket_templates.length ||
        lib.default_bucket_template.trim());
}
async function loadPersonalBudgetLibraryRaw(userId) {
    const { data, error } = await supabase
        .from("user_settings")
        .select("settings")
        .eq("user_id", userId)
        .maybeSingle();
    if (error || !data?.settings || typeof data.settings !== "object" || Array.isArray(data.settings)) {
        return null;
    }
    return data.settings[LIB_KEY] ?? null;
}
async function clearPersonalBudgetLibrary(userId) {
    const { data, error: loadErr } = await supabase
        .from("user_settings")
        .select("settings")
        .eq("user_id", userId)
        .maybeSingle();
    if (loadErr || !data?.settings || typeof data.settings !== "object" || Array.isArray(data.settings)) {
        return;
    }
    const current = data.settings;
    if (!(LIB_KEY in current))
        return;
    const next = { ...current };
    delete next[LIB_KEY];
    await supabase.from("user_settings").upsert({
        user_id: userId,
        settings: next,
    }, { onConflict: "user_id" });
}
/** Merged org + personal settings (use for reads across the app). */
export async function loadRawUserSettings(userId) {
    return loadEffectiveUserSettings(userId);
}
export async function patchOrgSettings(userId, patch) {
    return saveOrgSettingsPatch(patch, userId);
}
export async function patchUserSettings(userId, patch) {
    const personal = pickPersonalSettingsPatch(patch);
    if (!Object.keys(personal).length) {
        const keys = Object.keys(patch).join(", ") || "(empty)";
        return `Nothing to save — unrecognized settings keys: ${keys}`;
    }
    return savePersonalUserSettingsPatch(userId, personal);
}
export async function removeUserSettingsKeys(userId, keys) {
    if (!keys.length)
        return null;
    const orgKeys = keys.filter((k) => ORG_KEY_SET.has(k));
    const personalKeys = keys.filter((k) => !ORG_KEY_SET.has(k));
    if (orgKeys.length) {
        const orgErr = await removeOrgSettingsKeys(orgKeys);
        if (orgErr)
            return orgErr;
    }
    if (!personalKeys.length)
        return null;
    const { data, error: loadErr } = await supabase
        .from("user_settings")
        .select("settings")
        .eq("user_id", userId)
        .maybeSingle();
    if (loadErr)
        return loadErr.message;
    const current = data?.settings && typeof data.settings === "object" && !Array.isArray(data.settings)
        ? data.settings
        : {};
    const next = { ...current };
    for (const key of personalKeys)
        delete next[key];
    const { error } = await supabase.from("user_settings").upsert({
        user_id: userId,
        settings: next,
    }, { onConflict: "user_id" });
    return error?.message ?? null;
}
export async function loadBudgetLibrary(userId) {
    const org = await loadOrgSettingsBlob();
    const orgLib = normalizeLibrary(org[LIB_KEY] ?? defaultBudgetLibrary());
    if (libraryHasContent(orgLib))
        return orgLib;
    // One-time promote: personal → org (admin write). Non-admins still read personal until migrated.
    const personalRaw = await loadPersonalBudgetLibraryRaw(userId);
    const personalLib = normalizeLibrary(personalRaw ?? defaultBudgetLibrary());
    if (!libraryHasContent(personalLib))
        return orgLib;
    const promoteErr = await saveOrgSettingsPatch({ [LIB_KEY]: personalLib }, userId);
    if (!promoteErr) {
        await clearPersonalBudgetLibrary(userId);
        return personalLib;
    }
    return personalLib;
}
export async function saveBudgetLibrary(userId, lib) {
    const err = await saveOrgSettingsPatch({ [LIB_KEY]: lib }, userId);
    if (!err) {
        // Drop legacy personal copy so org stays the single source of truth.
        await clearPersonalBudgetLibrary(userId);
    }
    return err;
}
function normalizeCol(name) {
    return name.replace(/[^a-z0-9]/gi, "").toLowerCase();
}
function mapColumns(rows, aliases) {
    if (!rows.length)
        return [];
    const headers = Object.keys(rows[0]);
    const byNorm = Object.fromEntries(headers.map((h) => [normalizeCol(h), h]));
    const rename = {};
    for (const [target, names] of Object.entries(aliases)) {
        for (const name of names) {
            const src = byNorm[normalizeCol(name)];
            if (src) {
                rename[src] = target;
                break;
            }
        }
    }
    return rows.map((row) => {
        const out = {};
        for (const [src, target] of Object.entries(rename)) {
            const v = row[src];
            out[target] = v == null || String(v).trim() === "" ? "" : String(v).trim();
        }
        for (const col of Object.values(rename)) {
            if (!(col in out))
                out[col] = "";
        }
        return out;
    });
}
const COST_CODE_ALIASES = {
    gl_account: ["GL Account", "GL Accou", "GL Acct"],
    cost_code: ["Cost Code", "Cost Cod"],
    description: ["Description"],
    type: ["Type"],
    cost_class: ["Cost Class"],
};
const COST_CLASS_ALIASES = {
    gl_acct: ["GL Acct", "GL Account", "GL Accou"],
    cost_class: ["Cost Class"],
    description: ["Cost Class Description", "Description"],
};
function sheetToRows(wb, sheetName) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet)
        return [];
    return XLSX.utils.sheet_to_json(sheet, { defval: "" });
}
function findSheet(wb, candidates) {
    const byLower = Object.fromEntries(wb.SheetNames.map((n) => [n.toLowerCase(), n]));
    for (const c of candidates) {
        const hit = byLower[c.toLowerCase()];
        if (hit)
            return hit;
    }
    for (const c of candidates) {
        const hit = wb.SheetNames.find((n) => n.toLowerCase().includes(c.toLowerCase()));
        if (hit)
            return hit;
    }
    return wb.SheetNames[0];
}
export function importCostCodesFromTable(rows) {
    return mapColumns(rows, COST_CODE_ALIASES);
}
export function importCostClassesFromTable(rows) {
    return mapColumns(rows, COST_CLASS_ALIASES);
}
export async function importCostCodesFile(file) {
    const buf = await file.arrayBuffer();
    if (file.name.toLowerCase().endsWith(".csv")) {
        const text = new TextDecoder().decode(buf);
        const wb = XLSX.read(text, { type: "string" });
        return importCostCodesFromTable(sheetToRows(wb, wb.SheetNames[0]));
    }
    const wb = XLSX.read(buf, { type: "array" });
    return importCostCodesFromTable(sheetToRows(wb, wb.SheetNames[0]));
}
export async function importCostClassesFile(file) {
    const buf = await file.arrayBuffer();
    if (file.name.toLowerCase().endsWith(".csv")) {
        const text = new TextDecoder().decode(buf);
        const wb = XLSX.read(text, { type: "string" });
        return importCostClassesFromTable(sheetToRows(wb, wb.SheetNames[0]));
    }
    const wb = XLSX.read(buf, { type: "array" });
    return importCostClassesFromTable(sheetToRows(wb, wb.SheetNames[0]));
}
export async function importPainterWorkbook(file) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const codesSheet = findSheet(wb, ["Painter Cost Codes", "Cost Codes", "cost codes"]);
    const classesSheet = findSheet(wb, ["cost classes", "Cost Classes"]);
    return {
        cost_codes: importCostCodesFromTable(sheetToRows(wb, codesSheet)),
        cost_classes: importCostClassesFromTable(sheetToRows(wb, classesSheet)),
    };
}
function lineExportRow(line, buckets, lib) {
    return {
        Bucket: bucketDisplay(line.Bucket, buckets, lib),
        Category: line.Category,
        "PDF Code": line["PDF Code"],
        Description: line.Description,
        Quantity: fmtCell(line.Quantity),
        UoM: line.UoM,
        "Unit Cost": fmtCell(line["Unit Cost"]),
        Amount: fmtCell(line.Amount),
        "Man Hours": fmtCell(line["Man Hours"]),
        Notes: line.Notes,
    };
}
function excelHours(hours) {
    if (!hours)
        return 0;
    const n = parseFloat(hours.replace(/,/g, ""));
    return Number.isFinite(n) ? n : 0;
}
export function budgetExcelExportRows(data, lib) {
    return buildSummaryRows(data.buckets, data.lines, lib, data.hide_zero_amounts, {
        combineByCostCode: data.combine_cost_codes_on_export !== false,
    }).map((r) => {
        const code = costCodeNumberOnly(r.costCode);
        const codeNum = Number(code);
        return {
            "Work Item": r.workItem,
            // Prefer real numbers so paste into company workbooks does not need "convert to number".
            "Cost Code": code && Number.isFinite(codeNum) ? codeNum : code,
            "Cost Class": r.costClass,
            Hours: excelHours(r.hours),
            Amount: Number.isFinite(r.amount) ? r.amount : 0,
            Notes: r.notes,
        };
    });
}
export function downloadBudgetExcel(data, lib) {
    const totalsRows = budgetExcelExportRows(data, lib);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(totalsRows), "Bucket Totals");
    const filename = exportFilename("budget", "xlsx", data.job_name);
    XLSX.writeFile(wb, filename);
}
export function downloadLinesCsv(data, lib) {
    const visible = data.lines.filter((l) => !l.Hidden);
    const rows = visible.map((l) => lineExportRow(l, data.buckets, lib));
    const ws = XLSX.utils.json_to_sheet(rows);
    const csv = XLSX.utils.sheet_to_csv(ws);
    triggerDownload(csv, exportFilename("budget-lines", "csv", data.job_name), "text/csv");
}
function triggerDownload(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}
