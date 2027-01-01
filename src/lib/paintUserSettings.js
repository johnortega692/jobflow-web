import { loadRawUserSettings } from "./budgetLibrary.js";
import { normalizeGoogleUrls } from "./googleSheetsConfig.js";
import { loadDefaultPaintVendorsFromJson } from "./paintVendorEmail.js";
import { loadPaintUserSettingsFromRaw } from "./paintUserSettingsLoad.js";
export const COMPOSE_EMAIL_METHOD_LABELS = {
    gmail: "Gmail (new browser tab)",
    mailto: "Windows default mail app (MAILTO)",
};
export function normalizeComposeEmailMethod(raw) {
    return raw === "mailto" ? "mailto" : "gmail";
}
export function composeEmailButtonLabel(method) {
    return method === "mailto" ? "Open in mail app" : "Open in Gmail";
}
export async function loadPaintUserSettings(userId) {
    const raw = await loadRawUserSettings(userId);
    let vendorsOverride;
    const hasVendors = Array.isArray(raw.vendors) &&
        raw.vendors.some((v) => v?.vendor_email?.trim());
    if (!hasVendors) {
        vendorsOverride = await loadDefaultPaintVendorsFromJson();
    }
    const settings = loadPaintUserSettingsFromRaw(raw, vendorsOverride);
    settings.google_urls = normalizeGoogleUrls(settings.google_urls);
    return settings;
}
export { DEFAULT_TRACKER_EMAIL_SCHEDULE } from "./trackerEmailSchedule.js";
export function listOpenBrushoutPreps(preps) {
    return preps.filter((p) => {
        const status = (p.status || "open").toLowerCase();
        return status === "open" || status === "brushouts_emailed";
    });
}
