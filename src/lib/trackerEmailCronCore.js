import { normalizeLetterheadSettings } from "../types/letterheadSettings.js";
import { createCronEmailPoster, isResendConfigured } from "./cronEmailSend.js";
import { JOBFLOW_SCHEDULE_FROM_NAME } from "./jobflowScheduleFrom.js";
import { loadAllProjectsAdmin } from "./loadAllProjectsAdmin.js";
import { loadEffectiveUserSettingsAdmin, loadOrgSettingsBlobAdmin } from "./orgSettingsAdmin.js";
import { loadPaintUserSettingsFromRaw } from "./paintUserSettingsLoad.js";
import { profileFromSettings } from "./userProfile.js";
import { sendBillingDueDigest, billingDueDigestHasContent, } from "./billingDueDigest.js";
import { sendFollowUpReminder, followUpReminderHasContent } from "./trackerFollowUpReminders.js";
import { effectiveScheduleWeekday, formatSendHourLabel, isWeekendWeekday, zonedCalendarDate, zonedWeekdayAndHour, weekdayLabel, } from "./trackerEmailSchedule.js";
import { sendNotesDigest } from "./notesDigestEmail.js";
import { sendRainTomorrowEmail } from "./rainTomorrowEmail.js";
import { sendWeeklyTrackerDigest } from "./trackerWeeklyDigest.js";
import { sendSiteReadyDigest, siteReadyDigestHasContent } from "./startupSiteReadyDigest.js";
import { listTrackerCronTargets, loadRawUserSettingsAdmin, ORG_TRACKER_CRON_TARGET, } from "./userSettingsAdmin.js";
function applyTimezone(timezone) {
    const tz = timezone.trim() || "America/Los_Angeles";
    try {
        process.env.TZ = tz;
    }
    catch {
        /* ignore */
    }
}
function cronTargetLabel(targetId) {
    return targetId === ORG_TRACKER_CRON_TARGET ? "org" : targetId;
}
async function loadCronSettings(targetId) {
    if (targetId === ORG_TRACKER_CRON_TARGET) {
        return loadOrgSettingsBlobAdmin();
    }
    return loadEffectiveUserSettingsAdmin(targetId);
}
function profileRecipient(raw) {
    const profile = profileFromSettings(normalizeLetterheadSettings(raw));
    return {
        email: profile.email.trim(),
        name: profile.name.trim() || "PM",
    };
}
async function resolvePrimaryRecipient(raw, paint, isOrgRun) {
    if (isOrgRun) {
        const userId = typeof raw.tracker_schedule_user_id === "string" ? raw.tracker_schedule_user_id.trim() : "";
        if (userId) {
            const personal = await loadRawUserSettingsAdmin(userId);
            const fromProfile = profileRecipient(personal);
            if (fromProfile.email)
                return fromProfile;
        }
        const email = paint.notification_primary_email.trim();
        const name = paint.notification_primary_name.trim();
        if (email)
            return { email, name: name || "PM" };
        return { email: "", name: "PM" };
    }
    return profileRecipient(raw);
}
export async function runTrackerEmailCron(slot) {
    const result = { slot, usersProcessed: 0, sent: [], skipped: [], errors: [] };
    const targetIds = await listTrackerCronTargets();
    if (!targetIds.length) {
        result.skipped.push("no cron targets (enable Scheduled emails master switch and Save)");
        return result;
    }
    const { projects, error: projectsError } = await loadAllProjectsAdmin();
    if (projectsError)
        throw new Error(projectsError);
    for (const targetId of targetIds) {
        result.usersProcessed += 1;
        const label = cronTargetLabel(targetId);
        const isOrgRun = targetId === ORG_TRACKER_CRON_TARGET;
        try {
            const raw = await loadCronSettings(targetId);
            const paint = loadPaintUserSettingsFromRaw(raw);
            const schedule = paint.tracker_email_schedule;
            if (!schedule.enabled) {
                result.skipped.push(`${label}: schedule disabled`);
                continue;
            }
            const urls = {
                fieldOrderUrl: (paint.google_urls.field_request_order ?? "").trim() ||
                    (process.env.GAS_SEND_EMAIL_URL ?? "").trim(),
            };
            const resendOk = isResendConfigured();
            const { email: primaryEmail, name: primaryName } = await resolvePrimaryRecipient(raw, paint, isOrgRun);
            if (!urls.fieldOrderUrl && !resendOk) {
                result.skipped.push(`${label}: missing Field Request Order URL (and Resend)`);
                continue;
            }
            const dailyBillingOnly = slot === "daily" &&
                schedule.daily.enabled &&
                schedule.daily.billing_due &&
                !schedule.daily.paint_followup &&
                !schedule.daily.wallcovering_followup &&
                !schedule.daily.installs;
            if (!primaryEmail && !dailyBillingOnly && slot !== "rain") {
                result.skipped.push(`${label}: missing profile email`);
                continue;
            }
            applyTimezone(schedule.timezone);
            const letterhead = normalizeLetterheadSettings(raw);
            const companyName = letterhead.company_name.trim() || "JobFlow";
            const gasPost = createCronEmailPoster(urls);
            const today = zonedCalendarDate(new Date(), schedule.timezone);
            const sendBase = {
                projects,
                primaryEmail,
                primaryName,
                companyName,
                companyAddress: letterhead.company_address,
                fromName: JOBFLOW_SCHEDULE_FROM_NAME,
                gasUrl: urls.fieldOrderUrl || "resend",
                logoUrl: letterhead.logo_url,
                gasPost,
                timezone: schedule.timezone,
                today,
            };
            if (slot === "daily" && schedule.daily.enabled) {
                if (schedule.daily.paint_followup) {
                    if (!primaryEmail) {
                        result.skipped.push(`${label}: paint follow-up skipped (no primary email)`);
                    }
                    else if (followUpReminderHasContent("paint", projects, today)) {
                        await sendFollowUpReminder({ kind: "paint", ...sendBase });
                        result.sent.push(`${label}: paint follow-up`);
                    }
                    else {
                        result.skipped.push(`${label}: paint follow-up (nothing due)`);
                    }
                }
                if (schedule.daily.wallcovering_followup) {
                    if (!primaryEmail) {
                        result.skipped.push(`${label}: wallcovering follow-up skipped (no primary email)`);
                    }
                    else if (followUpReminderHasContent("wallcovering", projects, today)) {
                        await sendFollowUpReminder({ kind: "wallcovering", ...sendBase });
                        result.sent.push(`${label}: wallcovering follow-up`);
                    }
                    else {
                        result.skipped.push(`${label}: wallcovering follow-up (nothing due)`);
                    }
                }
                if (schedule.daily.installs) {
                    if (!primaryEmail) {
                        result.skipped.push(`${label}: installs skipped (no primary email)`);
                    }
                    else if (followUpReminderHasContent("installs", projects, today)) {
                        await sendFollowUpReminder({ kind: "installs", ...sendBase });
                        result.sent.push(`${label}: installs reminder`);
                    }
                    else {
                        result.skipped.push(`${label}: installs (nothing upcoming)`);
                    }
                }
                if (schedule.daily.billing_due) {
                    if (billingDueDigestHasContent(projects, today)) {
                        const billing = await sendBillingDueDigest({ ...sendBase });
                        result.sent.push(`${label}: billing due 4-day reminder (${billing.pmCount} PM${billing.pmCount === 1 ? "" : "s"})`);
                    }
                    else {
                        result.skipped.push(`${label}: billing due (no jobs 4 days from due with ICBI PM email)`);
                    }
                }
            }
            else if (slot === "daily" && !schedule.daily.enabled) {
                result.skipped.push(`${label}: daily schedule disabled`);
            }
            if (slot === "weekly" && schedule.weekly.enabled) {
                const { weekday } = zonedWeekdayAndHour(new Date(), schedule.timezone);
                const digestDay = effectiveScheduleWeekday(schedule.weekly.digest_weekday);
                const wcDigestDay = effectiveScheduleWeekday(schedule.weekly.wallcovering_digest_weekday, digestDay);
                if (schedule.weekly.combined_digest) {
                    const digestDue = schedule.weekly.digest_every_weekday || weekday === digestDay;
                    if (!digestDue) {
                        result.skipped.push(`${label}: combined digest skipped (not ${weekdayLabel(digestDay)})`);
                    }
                    else if (!primaryEmail) {
                        result.skipped.push(`${label}: combined digest skipped (no primary email)`);
                    }
                    else {
                        await sendWeeklyTrackerDigest({ kind: "combined", ...sendBase });
                        result.sent.push(`${label}: combined weekly digest`);
                    }
                }
                if (schedule.weekly.wallcovering_digest) {
                    if (weekday !== wcDigestDay) {
                        result.skipped.push(`${label}: wallcovering digest skipped (not ${weekdayLabel(wcDigestDay)})`);
                    }
                    else if (!primaryEmail) {
                        result.skipped.push(`${label}: wallcovering digest skipped (no primary email)`);
                    }
                    else {
                        await sendWeeklyTrackerDigest({ kind: "wallcovering", ...sendBase });
                        result.sent.push(`${label}: wallcovering weekly digest`);
                    }
                }
            }
            else if (slot === "weekly" && !schedule.weekly.enabled) {
                result.skipped.push(`${label}: weekly schedule disabled`);
            }
            if (slot === "rain") {
                const { weekday, hour } = zonedWeekdayAndHour(new Date(), schedule.timezone);
                if (!schedule.rain_watch.enabled) {
                    result.skipped.push(`${label}: rain tomorrow disabled`);
                }
                else if (weekday !== schedule.rain_watch.send_weekday) {
                    result.skipped.push(`${label}: rain tomorrow skipped (not ${weekdayLabel(schedule.rain_watch.send_weekday)})`);
                }
                else if (hour !== schedule.rain_watch.send_hour) {
                    result.skipped.push(`${label}: rain tomorrow skipped (not ${formatSendHourLabel(schedule.rain_watch.send_hour)})`);
                }
                else {
                    const rain = await sendRainTomorrowEmail({ ...sendBase });
                    if (rain.sent) {
                        const missing = rain.jobsWithoutCrew
                            ? `, ${rain.jobsWithoutCrew} with no assigned crew`
                            : "";
                        result.sent.push(`${label}: rain tomorrow (${rain.people} ${rain.people === 1 ? "person" : "people"}, ${rain.jobCount} job${rain.jobCount === 1 ? "" : "s"}${missing})`);
                    }
                    else if (rain.jobsWithoutCrew) {
                        result.skipped.push(`${label}: rain tomorrow (exterior rain, but no superintendent, PM, or foreman email)`);
                    }
                    else {
                        result.skipped.push(`${label}: rain tomorrow (no exterior rain)`);
                    }
                }
            }
            if (slot === "notes") {
                const { weekday, hour } = zonedWeekdayAndHour(new Date(), schedule.timezone);
                if (!schedule.notes_digest.enabled) {
                    result.skipped.push(`${label}: notes digest disabled`);
                }
                else if (isWeekendWeekday(weekday)) {
                    result.skipped.push(`${label}: notes digest skipped (weekdays only)`);
                }
                else if (hour !== schedule.notes_digest.send_hour) {
                    result.skipped.push(`${label}: notes digest skipped (not ${formatSendHourLabel(schedule.notes_digest.send_hour)})`);
                }
                else if (!primaryEmail) {
                    result.skipped.push(`${label}: notes digest skipped (no primary email)`);
                }
                else {
                    const digest = await sendNotesDigest({ ...sendBase });
                    if (digest.sent) {
                        result.sent.push(`${label}: notes digest (${digest.dueToday} due today, ${digest.overdue} overdue)`);
                    }
                    else {
                        result.skipped.push(`${label}: notes digest (nothing due)`);
                    }
                }
            }
            if (slot === "monday") {
                if (!schedule.weekly.enabled) {
                    result.skipped.push(`${label}: weekly schedule disabled (Monday site-ready)`);
                }
                else if (schedule.weekly.startup_site_ready) {
                    if (!primaryEmail) {
                        result.skipped.push(`${label}: Monday site-ready skipped (no primary email)`);
                    }
                    else if (siteReadyDigestHasContent(projects)) {
                        await sendSiteReadyDigest({ ...sendBase });
                        result.sent.push(`${label}: Monday site-ready digest`);
                    }
                    else {
                        result.skipped.push(`${label}: Monday site-ready digest (nothing due)`);
                    }
                }
                else {
                    result.skipped.push(`${label}: Monday site-ready disabled`);
                }
            }
        }
        catch (e) {
            result.errors.push({
                userId: label,
                message: e instanceof Error ? e.message : "Unknown cron error",
            });
        }
    }
    return result;
}
