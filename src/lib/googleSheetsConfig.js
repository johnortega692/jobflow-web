export const GOOGLE_URL_FIELDS = [
    {
        key: "field_request_order",
        title: "Field Request Order URL",
        hint: "Gmail send for Field Tools orders (sendOrderEmail) and all JobFlow emails (sendJobFlowEmail). Must match Supabase edge secret GAS_SEND_EMAIL_URL.",
    },
];
export const DEFAULT_GOOGLE_URLS = {
    field_request_order: "",
};
export const PAINT_VENDOR_OPTIONS = [
    "PPG",
    "Sherwin Williams",
    "Benjamin Moore",
    "Dunn Edwards",
    "Vista",
];
export const PAINT_VENDOR_CODES = {
    PPG: "PPG",
    "Sherwin Williams": "SW",
    "Benjamin Moore": "BM",
    "Dunn Edwards": "DE",
    Vista: "VISTA",
};
export function normalizeGoogleUrls(raw) {
    const out = { ...DEFAULT_GOOGLE_URLS };
    if (!raw)
        return out;
    for (const { key } of GOOGLE_URL_FIELDS) {
        const v = raw[key]?.trim();
        if (v)
            out[key] = v;
    }
    return out;
}
export function validateGoogleUrl(url) {
    const trimmed = url.trim();
    if (!trimmed)
        return null;
    if (!trimmed.startsWith("https://script.google.com/macros/s/")) {
        return "URL must start with https://script.google.com/macros/s/";
    }
    return null;
}
export function validateGoogleUrls(urls) {
    for (const { key, title } of GOOGLE_URL_FIELDS) {
        const err = validateGoogleUrl(urls[key] ?? "");
        if (err)
            return `${title}: ${err}`;
    }
    return null;
}
export function defaultGoogleSheetsProjectFields() {
    return {
        sheet_job_info: "",
        sheet_start_date: "",
        sheet_gc: "",
        sheet_location: "",
        paint_vendor: "PPG",
        user_name: "",
        nights: false,
    };
}
export function parseGoogleSheetsProjectFields(raw) {
    const base = defaultGoogleSheetsProjectFields();
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return base;
    const o = raw;
    const vendor = String(o.paint_vendor ?? base.paint_vendor);
    return {
        sheet_job_info: String(o.sheet_job_info ?? ""),
        sheet_start_date: String(o.sheet_start_date ?? ""),
        sheet_gc: String(o.sheet_gc ?? ""),
        sheet_location: String(o.sheet_location ?? ""),
        paint_vendor: PAINT_VENDOR_OPTIONS.includes(vendor)
            ? vendor
            : base.paint_vendor,
        user_name: String(o.user_name ?? ""),
        nights: Boolean(o.nights),
    };
}
