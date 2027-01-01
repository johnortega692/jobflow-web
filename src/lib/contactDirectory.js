import * as XLSX from "xlsx";
import { loadRawUserSettings } from "./budgetLibrary";
import { supabase } from "./supabase.js";
import { defaultContactDirectory, emptyArchitectEntry, emptyGcEntry, emptyMaterialVendor, } from "../types/contactDirectory";
const VENDORS_KEY = "material_vendors";
const ARCHITECTS_KEY = "architects";
const GCS_KEY = "general_contractors";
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
const VENDOR_ALIASES = {
    name: ["Name", "Contact", "Vendor", "Vendor Name"],
    email: ["Email", "E-mail", "Email Address", "Vendor Email"],
    phone: ["Phone", "Telephone", "Cell", "Mobile"],
    products: ["Products", "Product", "Company", "Manufacturer", "Product Lines"],
};
const ARCHITECT_ALIASES = {
    company: ["Company", "Name", "Architect", "Firm", "Company Name"],
    address: ["Address", "Addr", "Mailing Address", "Street Address"],
};
const GC_ALIASES = {
    name: ["Name", "GC", "Company", "GC Name", "General Contractor", "Contractor"],
    address: ["Address", "Addr", "Mailing Address", "Street Address", "Office Address"],
    office_phone: ["Office Phone", "Phone", "Telephone", "Main Phone", "Office"],
};
export async function parseSpreadsheetFile(file) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array" });
    const sheetName = wb.SheetNames[0];
    if (!sheetName)
        return [];
    const sheet = wb.Sheets[sheetName];
    return XLSX.utils.sheet_to_json(sheet, { defval: "" });
}
function normalizeVendor(row) {
    const name = row.name?.trim() ?? "";
    const email = row.email?.trim() ?? "";
    const products = row.products?.trim() ?? "";
    if (!name && !email && !products)
        return null;
    return {
        name,
        email,
        phone: row.phone?.trim() ?? "",
        products,
    };
}
function normalizeArchitect(row) {
    const company = row.company?.trim() ?? "";
    const address = row.address?.trim() ?? "";
    if (!company && !address)
        return null;
    return { company, address };
}
function normalizeGc(row) {
    const name = row.name?.trim() ?? "";
    const address = row.address?.trim() ?? "";
    const office_phone = row.office_phone?.trim() ?? "";
    if (!name && !address && !office_phone)
        return null;
    return { name, address, office_phone };
}
function vendorKey(v) {
    return `${v.name.toLowerCase()}|${v.email.toLowerCase()}`;
}
function architectKey(a) {
    return a.company.toLowerCase();
}
function gcKey(g) {
    return g.name.toLowerCase();
}
export function parseMaterialVendorsFromRows(rows) {
    return mapColumns(rows, VENDOR_ALIASES)
        .map(normalizeVendor)
        .filter((v) => v !== null);
}
export function parseArchitectsFromRows(rows) {
    return mapColumns(rows, ARCHITECT_ALIASES)
        .map(normalizeArchitect)
        .filter((a) => a !== null);
}
export function parseGeneralContractorsFromRows(rows) {
    return mapColumns(rows, GC_ALIASES)
        .map(normalizeGc)
        .filter((g) => g !== null);
}
export function mergeMaterialVendors(existing, imported, mode) {
    if (mode === "replace")
        return dedupeMaterialVendors(imported);
    const seen = new Set(existing.map(vendorKey));
    const next = [...existing];
    for (const v of imported) {
        const key = vendorKey(v);
        if (seen.has(key))
            continue;
        seen.add(key);
        next.push(v);
    }
    return next;
}
export function mergeArchitects(existing, imported, mode) {
    if (mode === "replace")
        return dedupeArchitects(imported);
    const seen = new Set(existing.map(architectKey));
    const next = [...existing];
    for (const a of imported) {
        const key = architectKey(a);
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        next.push(a);
    }
    return next;
}
export function mergeGeneralContractors(existing, imported, mode) {
    if (mode === "replace")
        return dedupeGeneralContractors(imported);
    const seen = new Set(existing.map(gcKey));
    const next = [...existing];
    for (const g of imported) {
        const key = gcKey(g);
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        next.push(g);
    }
    return next;
}
function dedupeMaterialVendors(vendors) {
    const seen = new Set();
    const out = [];
    for (const v of vendors) {
        const key = vendorKey(v);
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push(v);
    }
    return out;
}
function dedupeArchitects(architects) {
    const seen = new Set();
    const out = [];
    for (const a of architects) {
        const key = architectKey(a);
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        out.push(a);
    }
    return out;
}
function dedupeGeneralContractors(gcs) {
    const seen = new Set();
    const out = [];
    for (const g of gcs) {
        const key = gcKey(g);
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        out.push(g);
    }
    return out;
}
export function searchMaterialVendors(vendors, query) {
    const q = query.trim().toLowerCase();
    if (!q)
        return [];
    return vendors.filter((v) => v.name.toLowerCase().includes(q) || v.products.toLowerCase().includes(q));
}
export function lookupArchitect(architects, company) {
    const q = company.trim().toLowerCase();
    if (!q)
        return null;
    return architects.find((a) => a.company.trim().toLowerCase() === q) ?? null;
}
export function lookupArchitectAddress(architects, company) {
    return lookupArchitect(architects, company)?.address.trim() || null;
}
export function lookupGeneralContractor(gcs, name) {
    const q = name.trim().toLowerCase();
    if (!q)
        return null;
    return gcs.find((g) => g.name.trim().toLowerCase() === q) ?? null;
}
function coerceMaterialVendor(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const name = String(o.name ?? "").trim();
    const email = String(o.email ?? o.vendor_email ?? "").trim();
    const phone = String(o.phone ?? "").trim();
    const products = String(o.products ?? "").trim();
    if (!name && !email && !products)
        return null;
    return { name, email, phone, products };
}
function coerceArchitect(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const company = String(o.company ?? o.name ?? "").trim();
    const address = String(o.address ?? "").trim();
    if (!company && !address)
        return null;
    return { company, address };
}
function coerceGc(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const name = String(o.name ?? o.company ?? "").trim();
    const address = String(o.address ?? "").trim();
    const office_phone = String(o.office_phone ?? o.phone ?? "").trim();
    if (!name && !address && !office_phone)
        return null;
    return { name, address, office_phone };
}
export function normalizeContactDirectory(raw) {
    const base = defaultContactDirectory();
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return base;
    const o = raw;
    const material_vendors = Array.isArray(o[VENDORS_KEY])
        ? dedupeMaterialVendors(o[VENDORS_KEY]
            .map(coerceMaterialVendor)
            .filter((v) => v !== null))
        : [];
    const architects = Array.isArray(o[ARCHITECTS_KEY])
        ? dedupeArchitects(o[ARCHITECTS_KEY]
            .map(coerceArchitect)
            .filter((a) => a !== null))
        : [];
    const general_contractors = Array.isArray(o[GCS_KEY])
        ? dedupeGeneralContractors(o[GCS_KEY]
            .map(coerceGc)
            .filter((g) => g !== null))
        : [];
    return { material_vendors, architects, general_contractors };
}
export async function loadContactDirectory(userId) {
    const raw = await loadRawUserSettings(userId);
    return normalizeContactDirectory({
        [VENDORS_KEY]: raw[VENDORS_KEY],
        [ARCHITECTS_KEY]: raw[ARCHITECTS_KEY],
        [GCS_KEY]: raw[GCS_KEY],
    });
}
export async function saveContactDirectory(_userId, data) {
    const material_vendors = dedupeMaterialVendors(data.material_vendors.filter((v) => v.name.trim() || v.email.trim() || v.products.trim()));
    const architects = dedupeArchitects(data.architects.filter((a) => a.company.trim() || a.address.trim()));
    const general_contractors = dedupeGeneralContractors(data.general_contractors.filter((g) => g.name.trim() || g.address.trim() || g.office_phone.trim()));
    const { error } = await supabase.rpc("save_contact_directory", {
        p_material_vendors: material_vendors,
        p_architects: architects,
        p_general_contractors: general_contractors,
    });
    return error?.message ?? null;
}
export { emptyMaterialVendor, emptyArchitectEntry, emptyGcEntry };
