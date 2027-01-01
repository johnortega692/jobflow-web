import { DEFAULT_EMAIL_SIGNATURE, normalizeEmailSignature, } from "./emailSignature.js";
import { normalizeTrackerEmailSchedule } from "./trackerEmailSchedule.js";
import { normalizeComposeEmailMethod } from "./paintUserSettings.js";
export function loadPaintUserSettingsFromRaw(raw, vendorsOverride) {
    const google = raw.google_urls && typeof raw.google_urls === "object" && !Array.isArray(raw.google_urls)
        ? raw.google_urls
        : {};
    const superEmails = Array.isArray(raw.super_emails)
        ? raw.super_emails.filter((s) => s?.email?.trim())
        : [];
    const qty = typeof raw.default_brushout_qty === "number" ? raw.default_brushout_qty : 6;
    const preps = Array.isArray(raw.brushout_preps)
        ? raw.brushout_preps
        : [];
    let vendors = [];
    if (Array.isArray(raw.vendors)) {
        vendors = raw.vendors.filter((v) => v?.vendor_email?.trim());
    }
    if (!vendors.length && vendorsOverride?.length) {
        vendors = vendorsOverride;
    }
    const signature = raw.signature
        ? normalizeEmailSignature(raw.signature)
        : { ...DEFAULT_EMAIL_SIGNATURE };
    const userName = typeof raw.user_name === "string" ? raw.user_name : "";
    const notificationPrimaryEmail = typeof raw.notification_primary_email === "string" ? raw.notification_primary_email.trim() : "";
    const notificationPrimaryName = typeof raw.notification_primary_name === "string" ? raw.notification_primary_name.trim() : "";
    return {
        google_urls: google,
        user_name: userName,
        notification_primary_email: notificationPrimaryEmail,
        notification_primary_name: notificationPrimaryName,
        super_emails: superEmails,
        default_brushout_qty: qty,
        brushout_preps: preps,
        vendors,
        signature,
        tracker_email_schedule: normalizeTrackerEmailSchedule(raw.tracker_email_schedule),
        compose_email_method: normalizeComposeEmailMethod(raw.compose_email_method),
    };
}
