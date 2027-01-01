import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { loadPaintUserSettings } from "../../lib/paintUserSettings";
import { mergeProfileIntoEmailSignature } from "../../lib/paintProfileDefaults";
import { profileFromSettings } from "../../lib/userProfile";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { loadProjectsForFollowUpReminders, sendFollowUpReminder, } from "../../lib/trackerFollowUpReminders";
import { loadProjectsForWeeklyDigest, sendWeeklyTrackerDigest, } from "../../lib/trackerWeeklyDigest";
import { sendSiteReadyDigest } from "../../lib/startupSiteReadyDigest";
import { BILLING_DUE_REMINDER_DAYS_BEFORE, loadProjectsForBillingDueDigest, sendBillingDueDigest, } from "../../lib/billingDueDigest";
import { createBrowserScheduleEmailPoster, resolveScheduleEmailUrls, } from "../../lib/scheduleEmailSend";
import { JOBFLOW_SCHEDULE_FROM_NAME } from "../../lib/jobflowScheduleFrom";
import { recordTrackerEmailCronStatus } from "../../lib/orgSettings";
import { buildTrackerEmailCronStatus, formatTrackerEmailCronStatusTime, trackerEmailCronStatusLabel, trackerEmailCronStatusTone, } from "../../lib/trackerEmailCronStatus";
import { DEFAULT_TRACKER_EMAIL_SCHEDULE, WEEKDAY_LABELS, formatSendHourLabel, trackerCronUtcHint, weekdayLabel, zonedCalendarDate, } from "../../lib/trackerEmailSchedule";
function scheduleSendChannel(data) {
    const urls = resolveScheduleEmailUrls(data.google_urls);
    const gasPost = createBrowserScheduleEmailPoster(urls);
    const gasUrl = urls.fieldOrderUrl;
    return { urls, gasPost, gasUrl };
}
export function TrackerEmailCronStatusBanner({ status, timezone, }) {
    if (!status) {
        return (_jsx("div", { className: "banner banner-info", children: "Automatic send: no run recorded yet. After the next scheduled send (~15:00 UTC), Sent or Error will show here with the date and time." }));
    }
    const source = status.source === "automatic" ? "Automatic" : "Send now";
    return (_jsxs("div", { className: `banner ${trackerEmailCronStatusTone(status)}`, children: [_jsx("strong", { children: trackerEmailCronStatusLabel(status) }), ` · ${source} · ${formatTrackerEmailCronStatusTime(status.at, timezone)}`, _jsx("div", { children: status.message })] }));
}
export function usePaintSettingsData(onDirtyChange) {
    const { user } = useAuth();
    const { settings: letterhead } = useLetterhead();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const ready = !loading && data !== null && Boolean(user?.id);
    const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(data, ready, onDirtyChange);
    useEffect(() => {
        if (!user?.id)
            return;
        setLoading(true);
        const profile = profileFromSettings(letterhead);
        void loadPaintUserSettings(user.id)
            .then((loaded) => setData({
            ...loaded,
            signature: mergeProfileIntoEmailSignature(loaded.signature, profile),
        }))
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load settings"))
            .finally(() => setLoading(false));
    }, [user?.id, letterhead.signer_name, letterhead.signer_title, letterhead.signer_phone, letterhead.signer_email]);
    const discard = useCallback(() => {
        const snapshot = readBaseline();
        if (snapshot)
            setData(snapshot);
    }, [readBaseline]);
    return {
        user,
        letterhead,
        data,
        setData,
        loading,
        error,
        setError,
        ready,
        markSaved,
        getIsDirty,
        discard,
    };
}
export function WeeklyDigestSection({ data, letterhead, brandingCompanyName, onStatus, }) {
    const { user } = useAuth();
    const [digestSending, setDigestSending] = useState(null);
    const [digestMessage, setDigestMessage] = useState(null);
    const [digestError, setDigestError] = useState(null);
    const { gasPost, gasUrl } = scheduleSendChannel(data);
    const profile = profileFromSettings(letterhead);
    const primaryEmail = profile.email.trim();
    const companyName = brandingCompanyName.trim() || letterhead.company_name.trim() || "JobFlow";
    async function sendDigest(kind) {
        setDigestSending(kind);
        setDigestMessage(null);
        setDigestError(null);
        if (!primaryEmail) {
            setDigestError("Set email on your Profile (Settings → My Profile).");
            setDigestSending(null);
            return;
        }
        async function remember(result, message) {
            const status = buildTrackerEmailCronStatus({
                source: "send_now",
                ok: result !== "error",
                sent: result === "sent" ? [message] : [],
                skipped: result === "skipped" ? [message] : [],
                errors: result === "error" ? [{ message }] : [],
                message,
            });
            onStatus?.(status);
            if (user?.id)
                await recordTrackerEmailCronStatus(user.id, status);
        }
        try {
            const { projects, error } = await loadProjectsForWeeklyDigest();
            if (error)
                throw new Error(error);
            if (kind === "site_ready") {
                const result = await sendSiteReadyDigest({
                    projects,
                    primaryEmail,
                    primaryName: profile.name.trim() || "PM",
                    companyName,
                    companyAddress: letterhead.company_address,
                    fromName: JOBFLOW_SCHEDULE_FROM_NAME,
                    gasUrl,
                    logoUrl: letterhead.logo_url,
                    gasPost,
                });
                const msg = result.sent
                    ? `Site-ready digest sent (${result.count} job${result.count === 1 ? "" : "s"}).`
                    : "Site-ready digest: nothing due right now.";
                setDigestMessage(msg);
                await remember(result.sent ? "sent" : "skipped", msg);
            }
            else {
                await sendWeeklyTrackerDigest({
                    kind,
                    projects,
                    primaryEmail,
                    primaryName: profile.name.trim() || "PM",
                    companyName,
                    companyAddress: letterhead.company_address,
                    fromName: JOBFLOW_SCHEDULE_FROM_NAME,
                    gasUrl,
                    logoUrl: letterhead.logo_url,
                    gasPost,
                });
                const msg = kind === "combined"
                    ? "Combined weekly submittal digest sent."
                    : "Wallcovering weekly digest sent.";
                setDigestMessage(msg);
                await remember("sent", msg);
            }
        }
        catch (e) {
            const msg = e instanceof Error ? e.message : "Could not send digest.";
            setDigestError(msg);
            await remember("error", msg);
        }
        finally {
            setDigestSending(null);
        }
    }
    return (_jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Weekly digests" }), (digestError || digestMessage) && (_jsx("div", { className: `banner ${digestError ? "banner-error" : "banner-ok"}`, children: digestError ?? digestMessage })), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: digestSending !== null, onClick: () => void sendDigest("combined"), children: digestSending === "combined" ? "Sending…" : "Send combined paint + WC digest" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: digestSending !== null, onClick: () => void sendDigest("wallcovering"), children: digestSending === "wallcovering" ? "Sending…" : "Send wallcovering digest only" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: digestSending !== null, onClick: () => void sendDigest("site_ready"), children: digestSending === "site_ready" ? "Sending…" : "Send Monday site-ready digest now" })] })] }));
}
export function BillingDueDigestSection({ data, letterhead, brandingCompanyName, onStatus, }) {
    const { user } = useAuth();
    const [sending, setSending] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const { gasPost, gasUrl } = scheduleSendChannel(data);
    const companyName = brandingCompanyName.trim() || letterhead.company_name.trim() || "JobFlow";
    async function sendNow() {
        setSending(true);
        setMessage(null);
        setError(null);
        try {
            const { projects, error: loadError } = await loadProjectsForBillingDueDigest();
            if (loadError)
                throw new Error(loadError);
            const result = await sendBillingDueDigest({
                projects,
                companyName,
                companyAddress: letterhead.company_address,
                fromName: JOBFLOW_SCHEDULE_FROM_NAME,
                gasUrl,
                logoUrl: letterhead.logo_url,
                gasPost,
                today: zonedCalendarDate(new Date(), data.tracker_email_schedule.timezone),
            });
            if (!result.sent) {
                const msg = `Billing due: no jobs are ${BILLING_DUE_REMINDER_DAYS_BEFORE} days from their Billing Due day today.`;
                setMessage(msg);
                const status = buildTrackerEmailCronStatus({
                    source: "send_now",
                    ok: true,
                    skipped: [msg],
                    message: msg,
                });
                onStatus?.(status);
                if (user?.id)
                    await recordTrackerEmailCronStatus(user.id, status);
            }
            else {
                const skipped = result.skippedNoPm > 0
                    ? ` (${result.skippedNoPm} job${result.skippedNoPm === 1 ? "" : "s"} skipped — no ICBI PM email)`
                    : "";
                const msg = `Billing due reminder sent to ${result.pmCount} ICBI PM${result.pmCount === 1 ? "" : "s"} (${result.count} job${result.count === 1 ? "" : "s"})${skipped}.`;
                setMessage(msg);
                const status = buildTrackerEmailCronStatus({
                    source: "send_now",
                    ok: true,
                    sent: [msg],
                    message: msg,
                });
                onStatus?.(status);
                if (user?.id)
                    await recordTrackerEmailCronStatus(user.id, status);
            }
        }
        catch (e) {
            const msg = e instanceof Error ? e.message : "Could not send billing due email.";
            setError(msg);
            const status = buildTrackerEmailCronStatus({
                source: "send_now",
                ok: false,
                errors: [{ message: msg }],
                message: msg,
            });
            onStatus?.(status);
            if (user?.id)
                await recordTrackerEmailCronStatus(user.id, status);
        }
        finally {
            setSending(false);
        }
    }
    return (_jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Billing due" }), (error || message) && (_jsx("div", { className: `banner ${error ? "banner-error" : "banner-ok"}`, children: error ?? message })), _jsx("div", { className: "row-gap wrap", children: _jsx("button", { type: "button", className: "btn btn-secondary", disabled: sending, onClick: () => void sendNow(), children: sending ? "Sending…" : `Send ${BILLING_DUE_REMINDER_DAYS_BEFORE}-day billing reminders now` }) })] }));
}
export function FollowUpRemindersSection({ data, letterhead, brandingCompanyName, onStatus, }) {
    const { user } = useAuth();
    const [sending, setSending] = useState(null);
    const [status, setStatus] = useState(null);
    const [statusError, setStatusError] = useState(null);
    const { gasPost, gasUrl } = scheduleSendChannel(data);
    const profile = profileFromSettings(letterhead);
    const primaryEmail = profile.email.trim();
    const companyName = brandingCompanyName.trim() || letterhead.company_name.trim() || "JobFlow";
    async function sendReminder(kind) {
        setSending(kind);
        setStatus(null);
        setStatusError(null);
        if (!primaryEmail) {
            setStatusError("Set email on your Profile (Settings → My Profile).");
            setSending(null);
            return;
        }
        try {
            const { projects, error } = await loadProjectsForFollowUpReminders();
            if (error)
                throw new Error(error);
            await sendFollowUpReminder({
                kind,
                projects,
                primaryEmail,
                primaryName: profile.name.trim() || "PM",
                companyName,
                companyAddress: letterhead.company_address,
                fromName: JOBFLOW_SCHEDULE_FROM_NAME,
                gasUrl,
                logoUrl: letterhead.logo_url,
                gasPost,
                timezone: data.tracker_email_schedule.timezone,
                today: zonedCalendarDate(new Date(), data.tracker_email_schedule.timezone),
            });
            const labels = {
                paint: "Paint follow-up reminder",
                wallcovering: "Wallcovering follow-up reminder",
                installs: "Upcoming installations reminder",
            };
            const msg = `${labels[kind]} sent.`;
            setStatus(msg);
            const recorded = buildTrackerEmailCronStatus({
                source: "send_now",
                ok: true,
                sent: [msg],
                message: msg,
            });
            onStatus?.(recorded);
            if (user?.id)
                await recordTrackerEmailCronStatus(user.id, recorded);
        }
        catch (e) {
            const msg = e instanceof Error ? e.message : "Could not send reminder.";
            setStatusError(msg);
            const recorded = buildTrackerEmailCronStatus({
                source: "send_now",
                ok: false,
                errors: [{ message: msg }],
                message: msg,
            });
            onStatus?.(recorded);
            if (user?.id)
                await recordTrackerEmailCronStatus(user.id, recorded);
        }
        finally {
            setSending(null);
        }
    }
    return (_jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Follow-up & install reminders" }), (statusError || status) && (_jsx("div", { className: `banner ${statusError ? "banner-error" : "banner-ok"}`, children: statusError ?? status })), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: sending !== null, onClick: () => void sendReminder("paint"), children: sending === "paint" ? "Sending…" : "Send paint follow-up reminder" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: sending !== null, onClick: () => void sendReminder("wallcovering"), children: sending === "wallcovering" ? "Sending…" : "Send wallcovering follow-up reminder" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: sending !== null, onClick: () => void sendReminder("installs"), children: sending === "installs" ? "Sending…" : "Send upcoming install reminder" })] })] }));
}
export function ScheduledEmailSection({ schedule, onChange, }) {
    function patchSchedule(patch) {
        onChange({ ...schedule, ...patch });
    }
    function patchDaily(patch) {
        onChange({ ...schedule, daily: { ...schedule.daily, ...patch } });
    }
    function patchWeekly(patch) {
        onChange({ ...schedule, weekly: { ...schedule.weekly, ...patch } });
    }
    return (_jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Scheduled emails (automatic)" }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.enabled, onChange: (e) => patchSchedule({ enabled: e.target.checked }) }), "Enable automatic tracker emails (company-wide)"] }), _jsxs("label", { children: ["Timezone for \"due today\" follow-ups", _jsx("input", { value: schedule.timezone, onChange: (e) => patchSchedule({ timezone: e.target.value }), placeholder: DEFAULT_TRACKER_EMAIL_SCHEDULE.timezone })] }), _jsxs("label", { children: ["Send automatic emails at", _jsx("select", { className: "paint-field-select", value: schedule.send_hour, disabled: !schedule.enabled, onChange: (e) => patchSchedule({ send_hour: Number(e.target.value) }), children: Array.from({ length: 24 }, (_, hour) => (_jsx("option", { value: hour, children: formatSendHourLabel(hour) }, hour))) })] }), _jsx("p", { className: "muted small", style: { margin: 0 }, children: "Uses the timezone above. Daily follow-ups, weekly digests, and site-ready all send at this hour." }), _jsxs("div", { className: "stack", children: [_jsx("h3", { className: "paint-col-head", children: "Daily follow-ups" }), _jsx("p", { className: "muted small", children: trackerCronUtcHint("daily", undefined, schedule.send_hour, schedule.timezone) }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.daily.enabled, onChange: (e) => patchDaily({ enabled: e.target.checked }) }), "Send daily follow-up / install reminders"] }), _jsxs("div", { className: "row-gap wrap", children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.daily.paint_followup, disabled: !schedule.daily.enabled, onChange: (e) => patchDaily({ paint_followup: e.target.checked }) }), "Paint follow-ups"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.daily.wallcovering_followup, disabled: !schedule.daily.enabled, onChange: (e) => patchDaily({ wallcovering_followup: e.target.checked }) }), "Wallcovering follow-ups"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.daily.installs, disabled: !schedule.daily.enabled, onChange: (e) => patchDaily({ installs: e.target.checked }) }), "Upcoming installs (14 days)"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.daily.billing_due, disabled: !schedule.daily.enabled, onChange: (e) => patchDaily({ billing_due: e.target.checked }) }), "Billing due (ICBI PM, 4 days before)"] })] }), _jsx("p", { className: "muted small", style: { margin: 0 }, children: "Billing due runs daily and emails each job's ICBI PM exactly 4 days before that job's Billing Due day." })] }), _jsxs("div", { className: "stack", children: [_jsx("h3", { className: "paint-col-head", children: "Weekly digest" }), _jsx("p", { className: "muted small", children: "Pick a send day and time to test without waiting for Friday or Monday." }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.weekly.enabled, onChange: (e) => patchWeekly({ enabled: e.target.checked }) }), "Send weekly submittal digests"] }), _jsxs("div", { className: "row-gap wrap", children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.weekly.combined_digest, disabled: !schedule.weekly.enabled, onChange: (e) => patchWeekly({ combined_digest: e.target.checked }) }), "Combined paint + wallcovering digest"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.weekly.wallcovering_digest, disabled: !schedule.weekly.enabled, onChange: (e) => patchWeekly({ wallcovering_digest: e.target.checked }) }), "Wallcovering digest only"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: schedule.weekly.startup_site_ready, disabled: !schedule.weekly.enabled, onChange: (e) => patchWeekly({ startup_site_ready: e.target.checked }) }), "Site-ready + Needs attention (contract / COI / billing)"] })] }), _jsxs("label", { children: ["Send paint / wallcovering digest on", _jsx("select", { className: "paint-field-select", value: schedule.weekly.digest_weekday, disabled: !schedule.weekly.enabled, onChange: (e) => patchWeekly({ digest_weekday: Number(e.target.value) }), children: WEEKDAY_LABELS.map((label, value) => (_jsx("option", { value: value, children: label }, label))) })] }), _jsx("p", { className: "muted small", style: { margin: 0 }, children: trackerCronUtcHint("digest", schedule.weekly.digest_weekday, schedule.send_hour, schedule.timezone) }), _jsxs("label", { children: ["Send site-ready digest on", _jsx("select", { className: "paint-field-select", value: schedule.weekly.site_ready_weekday, disabled: !schedule.weekly.enabled, onChange: (e) => patchWeekly({ site_ready_weekday: Number(e.target.value) }), children: WEEKDAY_LABELS.map((label, value) => (_jsx("option", { value: value, children: label }, label))) })] }), _jsxs("p", { className: "muted small", style: { margin: 0 }, children: [trackerCronUtcHint("site_ready", schedule.weekly.site_ready_weekday, schedule.send_hour, schedule.timezone), ". Defaults are Friday digest and Monday site-ready.", schedule.weekly.digest_weekday === schedule.weekly.site_ready_weekday
                                ? ` Both will send on ${weekdayLabel(schedule.weekly.digest_weekday)}.`
                                : ""] })] })] }));
}
