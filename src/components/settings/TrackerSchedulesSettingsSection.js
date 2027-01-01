import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { patchOrgSettings } from "../../lib/budgetLibrary";
import { loadOrgSettingsBlob, recordTrackerEmailCronStatus } from "../../lib/orgSettings";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
import { usePaintSettingsData } from "./paintSettingsShared";
import { normalizeTrackerEmailCronStatus, buildTrackerEmailCronStatus, formatTrackerEmailCronStatusTime, } from "../../lib/trackerEmailCronStatus";
import { useAuth } from "../../contexts/AuthContext";
import { JOBFLOW_SCHEDULE_FROM_NAME } from "../../lib/jobflowScheduleFrom";
import { createBrowserScheduleEmailPoster, resolveScheduleEmailUrls, } from "../../lib/scheduleEmailSend";
import { loadProjectsForFollowUpReminders, sendFollowUpReminder, followUpReminderHasContent, } from "../../lib/trackerFollowUpReminders";
import { loadProjectsForWeeklyDigest, sendWeeklyTrackerDigest, } from "../../lib/trackerWeeklyDigest";
import { sendNotesDigest } from "../../lib/notesDigestEmail";
import { sendRainTomorrowEmail } from "../../lib/rainTomorrowEmail";
import { sendSiteReadyDigest, siteReadyDigestHasContent } from "../../lib/startupSiteReadyDigest";
import { BILLING_DUE_REMINDER_DAYS_BEFORE, billingDueDigestHasContent, loadProjectsForBillingDueDigest, sendBillingDueDigest, } from "../../lib/billingDueDigest";
import { WEEKDAY_LABELS, effectiveScheduleWeekday, formatSendHourLabel, trackerSlotsForWeekday, zonedCalendarDate, } from "../../lib/trackerEmailSchedule";
import { profileFromSettings } from "../../lib/userProfile";
const TIMEZONES = [
    "America/Los_Angeles",
    "America/Denver",
    "America/Phoenix",
    "America/Chicago",
    "America/New_York",
    "Pacific/Honolulu",
];
function timezoneShort(tz) {
    try {
        return (new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" })
            .formatToParts(new Date())
            .find((part) => part.type === "timeZoneName")?.value ?? tz);
    }
    catch {
        return tz;
    }
}
function cronSentChips(sent) {
    const rules = [
        { test: /notes digest|follow-ups digest/i, label: "Follow-ups digest" },
        { test: /rain tomorrow/i, label: "Rain tomorrow" },
        { test: /site-ready/i, label: "Monday site-ready digest" },
        { test: /combined/i, label: "Combined weekly digest" },
        { test: /wallcovering weekly|wallcovering digest/i, label: "Wallcovering weekly digest" },
        { test: /paint follow-up/i, label: "Paint follow-up" },
        { test: /wallcovering follow-up/i, label: "Wallcovering follow-up" },
        { test: /installs/i, label: "Upcoming installs" },
        { test: /billing due/i, label: "Billing due" },
    ];
    const chips = [];
    for (const row of sent) {
        const hit = rules.find((rule) => rule.test.test(row));
        const label = hit?.label ?? row.replace(/^[^:]+:\s*/, "");
        if (label && !chips.includes(label))
            chips.push(label);
    }
    return chips;
}
function ScheduleToggle({ checked, onChange, disabled, label, }) {
    return (_jsx("button", { type: "button", role: "switch", "aria-checked": checked, "aria-label": label, disabled: disabled, className: `sched-toggle${checked ? " is-on" : ""}`, onClick: () => onChange(!checked), children: _jsx("span", { className: "sched-toggle-knob" }) }));
}
function SendNowButton({ busy, disabled, onClick, label = "Send now", }) {
    return (_jsxs("button", { type: "button", className: "btn btn-secondary sched-send-btn", disabled: disabled || busy, onClick: onClick, children: [_jsxs("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": true, children: [_jsx("path", { d: "M22 2 11 13" }), _jsx("path", { d: "M22 2 15 22l-4-9-9-4 20-7z" })] }), busy ? "Sending…" : label] }));
}
function WeekdaySelect({ value, everyWeekday, allowEveryWeekday, disabled, onChange, onEveryWeekday, }) {
    return (_jsxs("select", { className: "sched-day-select", value: everyWeekday ? "every" : value, disabled: disabled, onChange: (e) => {
            if (e.target.value === "every") {
                onEveryWeekday?.(true);
                return;
            }
            onEveryWeekday?.(false);
            onChange(Number(e.target.value));
        }, "aria-label": "Send day", children: [allowEveryWeekday ? _jsx("option", { value: "every", children: "Every day" }) : null, WEEKDAY_LABELS.map((label, day) => (_jsx("option", { value: day, children: label }, label)))] }));
}
export function TrackerSchedulesSettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const { isAdmin } = useAuth();
    const { user, data, setData, loading, error, setError, ready, letterhead, markSaved, getIsDirty, discard, } = usePaintSettingsData(onDirtyChange);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const [cronStatus, setCronStatus] = useState(null);
    const [sending, setSending] = useState(null);
    const [sendNote, setSendNote] = useState(null);
    useEffect(() => {
        void loadOrgSettingsBlob().then((blob) => {
            setCronStatus(normalizeTrackerEmailCronStatus(blob.tracker_email_cron_status));
        });
    }, []);
    const persist = useCallback(async () => {
        if (!user?.id || !data)
            return false;
        if (readOnly)
            return true;
        setSaving(true);
        setMessage(null);
        setError(null);
        const errOrg = await patchOrgSettings(user.id, {
            tracker_email_schedule: data.tracker_email_schedule,
            tracker_schedule_user_id: user.id,
        });
        setSaving(false);
        if (errOrg) {
            setError(errOrg);
            return false;
        }
        markSaved();
        setMessage("All changes saved");
        return true;
    }, [data, markSaved, readOnly, setError, user?.id]);
    useEffect(() => {
        if (!ready || !onBindActions)
            return;
        onBindActions({ save: persist, discard, getIsDirty });
    }, [ready, onBindActions, persist, discard, getIsDirty]);
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading schedule settings\u2026" });
    if (!data || !user?.id)
        return null;
    const schedule = data.tracker_email_schedule;
    const profile = profileFromSettings(letterhead);
    const profileName = profile.name.trim();
    const profileEmail = profile.email.trim();
    const tzShort = timezoneShort(schedule.timezone);
    const hourLabel = formatSendHourLabel(schedule.send_hour);
    const dirty = getIsDirty();
    const chips = cronStatus?.sent?.length ? cronSentChips(cronStatus.sent) : [];
    function patchSchedule(patch) {
        setData((d) => (d ? { ...d, tracker_email_schedule: { ...d.tracker_email_schedule, ...patch } } : d));
    }
    function patchDaily(patch) {
        setData((d) => d
            ? { ...d, tracker_email_schedule: { ...d.tracker_email_schedule, daily: { ...d.tracker_email_schedule.daily, ...patch } } }
            : d);
    }
    function patchRain(patch) {
        setData((d) => d
            ? {
                ...d,
                tracker_email_schedule: {
                    ...d.tracker_email_schedule,
                    rain_watch: { ...d.tracker_email_schedule.rain_watch, ...patch },
                },
            }
            : d);
    }
    function patchNotes(patch) {
        setData((d) => d
            ? {
                ...d,
                tracker_email_schedule: {
                    ...d.tracker_email_schedule,
                    notes_digest: { ...d.tracker_email_schedule.notes_digest, ...patch },
                },
            }
            : d);
    }
    function patchWeekly(patch) {
        setData((d) => d
            ? {
                ...d,
                tracker_email_schedule: {
                    ...d.tracker_email_schedule,
                    weekly: { ...d.tracker_email_schedule.weekly, ...patch },
                },
            }
            : d);
    }
    async function onSave(e) {
        e.preventDefault();
        await persist();
    }
    async function runTestSend(key, work) {
        setSending(key);
        setSendNote(null);
        try {
            if (!data)
                throw new Error("Schedule settings are still loading.");
            const ctx = testSendContext(data, letterhead.company_name, letterhead.company_address, letterhead.logo_url, { email: profileEmail, name: profileName });
            if (!ctx.primaryEmail) {
                throw new Error("Set Email on your Profile before sending a test copy.");
            }
            const text = await work(ctx);
            setSendNote({ ok: true, text });
            const status = buildTrackerEmailCronStatus({ source: "send_now", ok: true, sent: [text], message: text });
            setCronStatus(status);
            if (user?.id)
                await recordTrackerEmailCronStatus(user.id, status);
        }
        catch (e) {
            const text = e instanceof Error ? e.message : "Could not send.";
            setSendNote({ ok: false, text });
            const status = buildTrackerEmailCronStatus({
                source: "send_now",
                ok: false,
                errors: [{ message: text }],
                message: text,
            });
            setCronStatus(status);
            if (user?.id)
                await recordTrackerEmailCronStatus(user.id, status);
        }
        finally {
            setSending(null);
        }
    }
    async function sendMondayMail() {
        setSending("monday_mail");
        setSendNote(null);
        const sent = [];
        const skipped = [];
        try {
            if (!data)
                throw new Error("Schedule settings are still loading.");
            const ctx = testSendContext(data, letterhead.company_name, letterhead.company_address, letterhead.logo_url, { email: profileEmail, name: profileName });
            if (!ctx.primaryEmail) {
                throw new Error("Set Email on your Profile before sending a test copy.");
            }
            const slots = trackerSlotsForWeekday(1, {
                digestWeekday: schedule.weekly.digest_weekday,
                wallcoveringDigestWeekday: schedule.weekly.wallcovering_digest_weekday,
                siteReadyWeekday: schedule.weekly.site_ready_weekday,
                notesDigestEnabled: schedule.notes_digest.enabled,
            });
            const today = zonedCalendarDate(new Date(), schedule.timezone);
            if (slots.includes("notes") && schedule.notes_digest.enabled) {
                const notes = await sendNotesTest(ctx);
                if (/nothing due/i.test(notes))
                    skipped.push(notes);
                else
                    sent.push(notes);
            }
            if (slots.includes("daily") && schedule.daily.enabled) {
                const loaded = await loadProjectsForFollowUpReminders();
                if (loaded.error)
                    throw new Error(loaded.error);
                const kinds = [];
                if (schedule.daily.paint_followup)
                    kinds.push("paint");
                if (schedule.daily.wallcovering_followup)
                    kinds.push("wallcovering");
                if (schedule.daily.installs)
                    kinds.push("installs");
                for (const kind of kinds) {
                    if (!followUpReminderHasContent(kind, loaded.projects, today, schedule.timezone)) {
                        skipped.push(`${kind} follow-up: nothing due`);
                        continue;
                    }
                    sent.push(await sendFollowUpKind(kind, ctx, schedule.timezone));
                }
                if (schedule.daily.billing_due) {
                    const billing = await loadProjectsForBillingDueDigest();
                    if (billing.error)
                        throw new Error(billing.error);
                    if (!billingDueDigestHasContent(billing.projects, today)) {
                        skipped.push("Billing due: nothing 4 days out");
                    }
                    else {
                        sent.push(await sendBillingTest(ctx));
                    }
                }
            }
            if (slots.includes("weekly") && schedule.weekly.enabled) {
                const digestDay = effectiveScheduleWeekday(schedule.weekly.digest_weekday);
                const wcDay = effectiveScheduleWeekday(schedule.weekly.wallcovering_digest_weekday, digestDay);
                if (schedule.weekly.combined_digest && digestDay === 1) {
                    sent.push(await sendDigestKind("combined", ctx));
                }
                if (schedule.weekly.wallcovering_digest && wcDay === 1) {
                    sent.push(await sendDigestKind("wallcovering", ctx));
                }
            }
            if (slots.includes("monday") && schedule.weekly.enabled && schedule.weekly.startup_site_ready) {
                const loaded = await loadProjectsForWeeklyDigest();
                if (loaded.error)
                    throw new Error(loaded.error);
                if (!siteReadyDigestHasContent(loaded.projects)) {
                    skipped.push("Site-ready: nothing due");
                }
                else {
                    sent.push(await sendSiteReadyTest(ctx));
                }
            }
            const text = [...sent, ...skipped.map((line) => `Skipped — ${line}`)].join(" · ") || "Monday has no scheduled mail turned on.";
            setSendNote({ ok: true, text });
            const status = buildTrackerEmailCronStatus({
                source: "send_now",
                ok: true,
                slots,
                sent,
                skipped,
                message: text,
            });
            setCronStatus(status);
            if (user?.id)
                await recordTrackerEmailCronStatus(user.id, status);
        }
        catch (e) {
            const text = e instanceof Error ? e.message : "Could not send Monday's mail.";
            setSendNote({ ok: false, text });
        }
        finally {
            setSending(null);
        }
    }
    return (_jsxs("form", { className: "stack sched-page", onSubmit: (e) => void onSave(e), children: [_jsxs("div", { className: "sched-title-row", children: [_jsx("h2", { children: "Schedules" }), isAdmin ? _jsx("span", { className: "sched-admin-badge", children: "ADMIN" }) : null] }), readOnly && _jsx(SharedSettingsNotice, {}), (error || sendNote) && (_jsx("div", { className: `banner ${error || (sendNote && !sendNote.ok) ? "banner-error" : "banner-ok"}`, children: error ?? sendNote?.text })), _jsxs("div", { className: `sched-run-banner${cronStatus?.sent.length ? " is-ok" : cronStatus ? " is-muted" : ""}`, children: [cronStatus ? (_jsxs(_Fragment, { children: [_jsxs("p", { children: [_jsx("span", { className: "sched-run-dot", "aria-hidden": true }), _jsxs("strong", { children: ["Last ", cronStatus.source === "automatic" ? "automatic run" : "send now"] }), " · ", formatTrackerEmailCronStatusTime(cronStatus.at, schedule.timezone)] }), chips.length ? (_jsx("div", { className: "sched-run-chips", children: chips.map((chip) => (_jsx("span", { children: chip }, chip))) })) : (_jsx("p", { className: "muted small", style: { margin: "0.35rem 0 0" }, children: cronStatus.message }))] })) : (_jsx("p", { className: "muted", style: { margin: 0 }, children: "Automatic send: no run recorded yet." })), _jsxs("div", { className: "sched-monday-test", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: readOnly || sending !== null, onClick: () => void sendMondayMail(), children: sending === "monday_mail" ? "Sending Monday’s mail…" : "Send Monday’s mail now" }), _jsx("p", { className: "muted small", children: "Sends the same emails Monday\u2019s automatic run sends. A single Send test only sends that one piece." })] })] }), _jsxs("section", { className: "sched-card", children: [_jsxs("div", { className: "sched-card-head", children: [_jsx(ScheduleToggle, { label: "Automatic tracker emails", checked: schedule.enabled, disabled: readOnly, onChange: (enabled) => patchSchedule({ enabled }) }), _jsxs("div", { className: "sched-card-copy", children: [_jsx("strong", { children: "Automatic tracker emails" }), _jsx("p", { children: "Company-wide. When off, nothing sends on schedule. Digests and Send now go to your Profile." })] })] }), _jsxs("div", { className: "sched-grid", children: [_jsxs("label", { children: ["Timezone", _jsxs("select", { value: TIMEZONES.includes(schedule.timezone) ? schedule.timezone : schedule.timezone, disabled: readOnly, onChange: (e) => patchSchedule({ timezone: e.target.value }), children: [!TIMEZONES.includes(schedule.timezone) ? (_jsx("option", { value: schedule.timezone, children: schedule.timezone })) : null, TIMEZONES.map((tz) => (_jsx("option", { value: tz, children: tz }, tz)))] })] }), _jsxs("label", { children: ["Send time (all automatic emails)", _jsx("select", { value: schedule.send_hour, disabled: readOnly, onChange: (e) => patchSchedule({ send_hour: Number(e.target.value) }), children: Array.from({ length: 24 }, (_, hour) => (_jsx("option", { value: hour, children: formatSendHourLabel(hour) }, hour))) })] }), _jsx("p", { className: "sched-recipient", children: profileEmail ? (_jsxs(_Fragment, { children: ["Sent to your Profile: ", _jsx("strong", { children: profileName || "PM" }), " · ", profileEmail] })) : (_jsx(_Fragment, { children: "Set Full name and Email on Profile. Scheduled emails use that address." })) })] })] }), _jsx("section", { className: "sched-card", children: _jsx(ScheduleRow, { title: "Follow-ups digest", detail: `Weekdays only · overdue, due today, and open flags · ${tzShort}`, checked: schedule.notes_digest.enabled, disabled: readOnly, busy: sending === "notes_digest", hour: schedule.notes_digest.send_hour, sendLabel: "Send test digest", onHour: (send_hour) => patchNotes({ send_hour }), onToggle: (enabled) => patchNotes({ enabled }), onSend: () => void runTestSend("notes_digest", sendNotesTest) }) }), _jsx("section", { className: "sched-card", children: _jsx(ScheduleRow, { title: "Rain tomorrow", detail: `Sundays · ${formatSendHourLabel(schedule.rain_watch.send_hour)} ${tzShort} · exterior jobs only · assigned superintendent, PM, and foreman`, checked: schedule.rain_watch.enabled, disabled: readOnly, busy: sending === "rain_watch", hour: schedule.rain_watch.send_hour, sendLabel: "Send now", onHour: (send_hour) => patchRain({ send_hour }), onToggle: (enabled) => patchRain({ enabled }), onSend: () => void runTestSend("rain_watch", sendRainTest) }) }), _jsxs("section", { className: "sched-card", children: [_jsxs("div", { className: "sched-card-head", children: [_jsx(ScheduleToggle, { label: "Send daily follow-up / install reminders", checked: schedule.daily.enabled, disabled: readOnly, onChange: (enabled) => patchDaily({ enabled }) }), _jsxs("div", { className: "sched-card-copy", children: [_jsx("strong", { children: "Send daily follow-up / install reminders" }), _jsxs("p", { children: ["weekdays \u00B7 Mon\u2013Fri \u00B7 ", hourLabel, " ", tzShort] })] }), _jsx("span", { className: "sched-hint", children: "Send now = test copy to you" })] }), _jsx(ScheduleRow, { title: "Paint follow-ups", detail: "Items due today, emailed to each assignee", meta: `Daily · ${hourLabel}`, checked: schedule.daily.paint_followup, disabled: readOnly || !schedule.daily.enabled, busy: sending === "paint", onToggle: (paint_followup) => patchDaily({ paint_followup }), onSend: () => void runTestSend("paint", (ctx) => sendFollowUpKind("paint", ctx, schedule.timezone)) }), _jsx(ScheduleRow, { title: "Wallcovering follow-ups", detail: "Items due today, emailed to each assignee", meta: `Daily · ${hourLabel}`, checked: schedule.daily.wallcovering_followup, disabled: readOnly || !schedule.daily.enabled, busy: sending === "wallcovering", onToggle: (wallcovering_followup) => patchDaily({ wallcovering_followup }), onSend: () => void runTestSend("wallcovering", (ctx) => sendFollowUpKind("wallcovering", ctx, schedule.timezone)) }), _jsx(ScheduleRow, { title: "Upcoming installs", detail: "Installs scheduled in the next 14 days", meta: `Daily · ${hourLabel}`, checked: schedule.daily.installs, disabled: readOnly || !schedule.daily.enabled, busy: sending === "installs", onToggle: (installs) => patchDaily({ installs }), onSend: () => void runTestSend("installs", (ctx) => sendFollowUpKind("installs", ctx, schedule.timezone)) }), _jsx(ScheduleRow, { title: "Billing due", detail: `Each job's ICBI PM, ${BILLING_DUE_REMINDER_DAYS_BEFORE} days before Billing Due`, meta: `Daily · ${hourLabel}`, checked: schedule.daily.billing_due, disabled: readOnly || !schedule.daily.enabled, busy: sending === "billing", onToggle: (billing_due) => patchDaily({ billing_due }), onSend: () => void runTestSend("billing", sendBillingTest) })] }), _jsxs("section", { className: "sched-card", children: [_jsxs("div", { className: "sched-card-head", children: [_jsx(ScheduleToggle, { label: "Send weekly submittal digests", checked: schedule.weekly.enabled, disabled: readOnly, onChange: (enabled) => patchWeekly({ enabled }) }), _jsxs("div", { className: "sched-card-copy", children: [_jsx("strong", { children: "Send weekly submittal digests" }), _jsxs("p", { children: ["pick a day per digest \u00B7 paint digest and site-ready can send every day, including Saturday and Sunday \u00B7 a single weekend day sends Monday \u00B7 ", hourLabel, " ", tzShort] })] }), _jsx("span", { className: "sched-hint", children: "Send now = test copy to you" })] }), _jsx(ScheduleRow, { title: "Combined paint + WC digest", detail: "Open submittals across paint and wallcovering", checked: schedule.weekly.combined_digest, disabled: readOnly || !schedule.weekly.enabled, busy: sending === "combined", weekday: schedule.weekly.digest_weekday, everyWeekday: schedule.weekly.digest_every_weekday, allowEveryWeekday: true, onWeekday: (digest_weekday) => patchWeekly({ digest_weekday }), onEveryWeekday: (digest_every_weekday) => patchWeekly({ digest_every_weekday }), onToggle: (combined_digest) => patchWeekly({ combined_digest }), onSend: () => void runTestSend("combined", (ctx) => sendDigestKind("combined", ctx)) }), _jsx(ScheduleRow, { title: "Wallcovering digest", detail: "Wallcovering-only submittal summary", checked: schedule.weekly.wallcovering_digest, disabled: readOnly || !schedule.weekly.enabled, busy: sending === "wc_digest", weekday: schedule.weekly.wallcovering_digest_weekday, onWeekday: (wallcovering_digest_weekday) => patchWeekly({ wallcovering_digest_weekday }), onToggle: (wallcovering_digest) => patchWeekly({ wallcovering_digest }), onSend: () => void runTestSend("wc_digest", (ctx) => sendDigestKind("wallcovering", ctx)) }), _jsx(ScheduleRow, { title: "Site-ready + Needs attention", detail: "Contract, COI and billing gaps", checked: schedule.weekly.startup_site_ready, disabled: readOnly || !schedule.weekly.enabled, busy: sending === "site_ready", weekday: schedule.weekly.site_ready_weekday, everyWeekday: schedule.weekly.site_ready_every_weekday, allowEveryWeekday: true, onWeekday: (site_ready_weekday) => patchWeekly({ site_ready_weekday }), onEveryWeekday: (site_ready_every_weekday) => patchWeekly({ site_ready_every_weekday }), onToggle: (startup_site_ready) => patchWeekly({ startup_site_ready }), onSend: () => void runTestSend("site_ready", sendSiteReadyTest) })] }), !readOnly && (_jsxs("div", { className: "sched-save-bar", children: [_jsx("span", { className: "muted", children: dirty ? "Unsaved changes" : message || "All changes saved" }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save schedule settings" })] }))] }));
}
function ScheduleRow({ title, detail, meta, checked, disabled, busy, weekday, everyWeekday, allowEveryWeekday, onWeekday, onEveryWeekday, hour, onHour, sendLabel, onToggle, onSend, }) {
    return (_jsxs("div", { className: "sched-row", children: [_jsxs("div", { className: "sched-row-main", children: [_jsx(ScheduleToggle, { label: title, checked: checked, disabled: disabled, onChange: onToggle }), _jsxs("div", { children: [_jsx("strong", { children: title }), _jsx("p", { children: detail })] })] }), typeof hour === "number" && onHour ? (_jsx("select", { className: "sched-day-select", value: hour, disabled: disabled, "aria-label": "Follow-ups digest send time", onChange: (e) => onHour(Number(e.target.value)), children: Array.from({ length: 24 }, (_, value) => (_jsx("option", { value: value, children: formatSendHourLabel(value) }, value))) })) : typeof weekday === "number" && onWeekday ? (_jsx(WeekdaySelect, { value: weekday, everyWeekday: everyWeekday, allowEveryWeekday: allowEveryWeekday, disabled: disabled, onChange: onWeekday, onEveryWeekday: onEveryWeekday })) : (_jsx("span", { className: "sched-row-meta", children: meta })), _jsx(SendNowButton, { busy: busy, label: sendLabel, onClick: onSend })] }));
}
function testSendContext(data, companyName, companyAddress, logoUrl, recipient) {
    const urls = resolveScheduleEmailUrls(data.google_urls);
    return {
        gasPost: createBrowserScheduleEmailPoster(urls),
        gasUrl: urls.fieldOrderUrl,
        primaryEmail: recipient.email.trim(),
        primaryName: recipient.name.trim() || "PM",
        companyName: companyName.trim() || "JobFlow",
        companyAddress,
        logoUrl,
        timezone: data.tracker_email_schedule.timezone,
    };
}
async function sendFollowUpKind(kind, ctx, timezone) {
    const { projects, error } = await loadProjectsForFollowUpReminders();
    if (error)
        throw new Error(error);
    await sendFollowUpReminder({
        kind,
        projects,
        primaryEmail: ctx.primaryEmail,
        primaryName: ctx.primaryName,
        companyName: ctx.companyName,
        companyAddress: ctx.companyAddress,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl: ctx.gasUrl,
        logoUrl: ctx.logoUrl,
        gasPost: ctx.gasPost,
        timezone,
        today: zonedCalendarDate(new Date(), timezone),
    });
    const labels = {
        paint: "Paint follow-up reminder sent.",
        wallcovering: "Wallcovering follow-up reminder sent.",
        installs: "Upcoming installations reminder sent.",
    };
    return labels[kind];
}
async function sendBillingTest(ctx) {
    const { projects, error } = await loadProjectsForBillingDueDigest();
    if (error)
        throw new Error(error);
    const result = await sendBillingDueDigest({
        projects,
        companyName: ctx.companyName,
        companyAddress: ctx.companyAddress,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl: ctx.gasUrl,
        logoUrl: ctx.logoUrl,
        gasPost: ctx.gasPost,
        today: zonedCalendarDate(new Date(), ctx.timezone),
    });
    if (!result.sent) {
        throw new Error(`Billing due: no jobs are ${BILLING_DUE_REMINDER_DAYS_BEFORE} days from their Billing Due day today.`);
    }
    return `Billing due reminder sent to ${result.pmCount} ICBI PM${result.pmCount === 1 ? "" : "s"} (${result.count} job${result.count === 1 ? "" : "s"}).`;
}
async function sendRainTest(ctx) {
    const { projects, error } = await loadProjectsForWeeklyDigest();
    if (error)
        throw new Error(error);
    const result = await sendRainTomorrowEmail({
        projects,
        companyName: ctx.companyName,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl: ctx.gasUrl,
        logoUrl: ctx.logoUrl,
        gasPost: ctx.gasPost,
        today: zonedCalendarDate(new Date(), ctx.timezone),
    });
    if (!result.sent) {
        if (result.jobsWithoutCrew) {
            throw new Error("Exterior jobs look wet tomorrow, but none have a superintendent, PM, or foreman email.");
        }
        throw new Error("No exterior jobs look wet tomorrow, so no email was sent.");
    }
    return `Rain tomorrow sent to ${result.people} ${result.people === 1 ? "person" : "people"} (${result.jobCount} job${result.jobCount === 1 ? "" : "s"}).`;
}
async function sendNotesTest(ctx) {
    const { projects, error } = await loadProjectsForWeeklyDigest();
    if (error)
        throw new Error(error);
    const result = await sendNotesDigest({
        projects,
        primaryEmail: ctx.primaryEmail,
        primaryName: ctx.primaryName,
        companyName: ctx.companyName,
        companyAddress: ctx.companyAddress,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl: ctx.gasUrl,
        logoUrl: ctx.logoUrl,
        gasPost: ctx.gasPost,
        today: zonedCalendarDate(new Date(), ctx.timezone),
    });
    if (!result.sent)
        return "Follow-ups digest: nothing due, so no email was sent.";
    return `Follow-ups digest sent (${result.dueToday} due today, ${result.overdue} overdue).`;
}
async function sendDigestKind(kind, ctx) {
    const { projects, error } = await loadProjectsForWeeklyDigest();
    if (error)
        throw new Error(error);
    await sendWeeklyTrackerDigest({
        kind,
        projects,
        primaryEmail: ctx.primaryEmail,
        primaryName: ctx.primaryName,
        companyName: ctx.companyName,
        companyAddress: ctx.companyAddress,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl: ctx.gasUrl,
        logoUrl: ctx.logoUrl,
        gasPost: ctx.gasPost,
    });
    return kind === "combined" ? "Combined weekly submittal digest sent." : "Wallcovering weekly digest sent.";
}
async function sendSiteReadyTest(ctx) {
    const { projects, error } = await loadProjectsForWeeklyDigest();
    if (error)
        throw new Error(error);
    const result = await sendSiteReadyDigest({
        projects,
        primaryEmail: ctx.primaryEmail,
        primaryName: ctx.primaryName,
        companyName: ctx.companyName,
        companyAddress: ctx.companyAddress,
        fromName: JOBFLOW_SCHEDULE_FROM_NAME,
        gasUrl: ctx.gasUrl,
        logoUrl: ctx.logoUrl,
        gasPost: ctx.gasPost,
    });
    if (!result.sent)
        throw new Error("Site-ready digest: nothing due right now.");
    return `Site-ready digest sent (${result.count} job${result.count === 1 ? "" : "s"}).`;
}
