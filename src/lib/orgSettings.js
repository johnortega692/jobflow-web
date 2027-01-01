import { normalizeGoogleUrls } from "./googleSheetsConfig.js";
import { mergeOrgAndPersonalSettings, pickOrgSettingsPatch, stripOrgKeysFromPersonalBlob, } from "./orgSettingsKeys.js";
import { supabase } from "./supabase.js";
export async function loadOrgSettingsBlob() {
    const { data, error } = await supabase
        .from("org_settings")
        .select("settings, google_urls")
        .eq("id", 1)
        .maybeSingle();
    if (error) {
        console.warn("org_settings load failed:", error.message);
        return {};
    }
    const settings = data?.settings && typeof data.settings === "object" && !Array.isArray(data.settings)
        ? data.settings
        : {};
    if (data?.google_urls && typeof data.google_urls === "object" && !Array.isArray(data.google_urls)) {
        settings.google_urls = data.google_urls;
    }
    return settings;
}
export async function loadOrgGoogleUrls() {
    const org = await loadOrgSettingsBlob();
    if (org.google_urls && typeof org.google_urls === "object" && !Array.isArray(org.google_urls)) {
        return normalizeGoogleUrls(org.google_urls);
    }
    return normalizeGoogleUrls(undefined);
}
export async function saveOrgSettingsPatch(patch, userId) {
    const orgPatch = pickOrgSettingsPatch(patch);
    const droppedKeys = Object.keys(patch).filter((key) => key !== "google_urls" && !(key in orgPatch));
    if (droppedKeys.length) {
        return `Unrecognized settings keys: ${droppedKeys.join(", ")}`;
    }
    const { google_urls: googleUrls, ...settingsPatch } = orgPatch;
    const current = await loadOrgSettingsBlob();
    const nextSettings = { ...current, ...settingsPatch };
    delete nextSettings.google_urls;
    const payload = {
        id: 1,
        settings: nextSettings,
        updated_by: userId,
        updated_at: new Date().toISOString(),
    };
    if (googleUrls && typeof googleUrls === "object") {
        payload.google_urls = googleUrls;
    }
    else if (current.google_urls) {
        payload.google_urls = current.google_urls;
    }
    const { error } = await supabase.from("org_settings").upsert(payload, { onConflict: "id" });
    return error?.message ?? null;
}
export async function recordTrackerEmailCronStatus(userId, status) {
    return saveOrgSettingsPatch({ tracker_email_cron_status: status }, userId);
}
export async function saveOrgGoogleUrls(urls, userId) {
    return saveOrgSettingsPatch({ google_urls: urls }, userId);
}
export async function removeOrgSettingsKeys(keys) {
    if (!keys.length)
        return null;
    const current = await loadOrgSettingsBlob();
    const next = { ...current };
    for (const key of keys)
        delete next[key];
    delete next.google_urls;
    const { data: row } = await supabase.from("org_settings").select("google_urls").eq("id", 1).maybeSingle();
    const googleUrls = row?.google_urls ?? {};
    const { error } = await supabase.from("org_settings").upsert({
        id: 1,
        settings: next,
        google_urls: googleUrls,
        updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    return error?.message ?? null;
}
const SIGNER_PDF_SHOW_KEYS = ["signer_name", "signer_title", "signer_phone", "signer_email"];
function mergePersonalSignerPdfShow(orgSettings, personalRow) {
    const personalPdfShow = personalRow.pdf_show;
    if (!personalPdfShow || typeof personalPdfShow !== "object" || Array.isArray(personalPdfShow)) {
        return orgSettings;
    }
    const orgPdfShow = orgSettings.pdf_show && typeof orgSettings.pdf_show === "object" && !Array.isArray(orgSettings.pdf_show)
        ? orgSettings.pdf_show
        : {};
    const personalShow = personalPdfShow;
    const mergedShow = { ...orgPdfShow };
    for (const key of SIGNER_PDF_SHOW_KEYS) {
        if (typeof personalShow[key] === "boolean")
            mergedShow[key] = personalShow[key];
    }
    return { ...orgSettings, pdf_show: mergedShow };
}
export async function loadEffectiveUserSettings(userId) {
    const [org, personalRow] = await Promise.all([loadOrgSettingsBlob(), loadPersonalUserSettingsRow(userId)]);
    const personal = stripOrgKeysFromPersonalBlob(personalRow);
    let merged = mergeOrgAndPersonalSettings(org, personal);
    merged = mergePersonalSignerPdfShow(merged, personalRow);
    if (org.google_urls) {
        merged.google_urls = org.google_urls;
    }
    return merged;
}
async function loadPersonalUserSettingsRow(userId) {
    const { data, error } = await supabase
        .from("user_settings")
        .select("settings")
        .eq("user_id", userId)
        .maybeSingle();
    if (error || !data?.settings || typeof data.settings !== "object" || Array.isArray(data.settings)) {
        return {};
    }
    return data.settings;
}
export async function savePersonalUserSettingsPatch(userId, patch) {
    const current = await loadPersonalUserSettingsRow(userId);
    const { error } = await supabase.from("user_settings").upsert({
        user_id: userId,
        settings: { ...current, ...patch },
    }, { onConflict: "user_id" });
    return error?.message ?? null;
}
