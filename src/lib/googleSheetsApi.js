import { authFetch } from "./apiAuth.js";
/** Server-side proxy to Google Apps Script (avoids browser CORS in production). */
export async function googleSheetsProxy(req) {
    const res = await authFetch("/api/google-sheets", {
        method: "POST",
        body: JSON.stringify(req),
    });
    const json = (await res.json().catch(() => ({})));
    if (!res.ok)
        throw new Error(json.error ?? `Google Sheets request failed (${res.status})`);
    return json;
}
export async function googleSheetsGet(baseUrl, query) {
    const clean = baseUrl.trim().replace(/\?.*$/, "");
    if (!clean)
        throw new Error("Field Request Order URL not configured in Settings → Mailing Settings.");
    const proxy = await googleSheetsProxy({ url: clean, method: "GET", query });
    const text = proxy.body ?? "";
    let json = {};
    try {
        json = text ? JSON.parse(text) : {};
    }
    catch {
        json = { raw: text };
    }
    return { status: proxy.status ?? 200, json, text };
}
export async function googleSheetsPost(baseUrl, payload, query) {
    const clean = baseUrl.trim().replace(/\?.*$/, "");
    if (!clean)
        throw new Error("Field Request Order URL not configured in Settings → Mailing Settings.");
    const proxy = await googleSheetsProxy({ url: clean, method: "POST", query, payload });
    const text = proxy.body ?? "";
    let json = {};
    try {
        json = text ? JSON.parse(text) : {};
    }
    catch {
        json = { raw: text };
    }
    return { status: proxy.status ?? 200, json, text };
}
