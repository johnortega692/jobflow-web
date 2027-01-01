import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "../../contexts/AuthContext";
import { loadCostCodeKeywords } from "../../lib/costCodeKeywordSettings";
import { DateInput } from "../DateInput";
import { FlagSwitch } from "../jobinfo/StageStepper";
import { toIsoDateValue } from "../../lib/dateInputUtils";
import { defaultPhaseId, phasesForTrade, placeGcActivity, upcomingEventTitle, upcomingSpanEnd, } from "../../lib/gcSchedulePlacement";
import { budgetPhaseIdForActivity } from "../../lib/gcSchedulePhaseMatch";
import { addUpcomingFromGcSchedule, updateUpcomingFromGcSchedule } from "../../lib/gcScheduleUpcoming";
import { rangeIsWeekendOnly } from "../../lib/spreadBudgetHours";
import { SpreadBudgetHours } from "./SpreadBudgetHours";
function activityFromItem(item) {
    return {
        key: item.id,
        activityId: item.activityId,
        name: item.name.trim(),
        group: item.group ?? "",
        block: item.block ?? "",
        trade: item.trade,
        alsoPaint: false,
        startIso: item.startIso || null,
        finishIso: item.finishIso || null,
        suggestedHours: item.hours,
        durationLabel: "",
    };
}
function scheduleBilling(billing, items) {
    const current = billing.gcSchedule;
    return {
        ...billing,
        gcSchedule: {
            fileName: current?.fileName ?? "",
            importedAt: current?.importedAt || new Date().toISOString(),
            items,
        },
    };
}
function statusLabel(item) {
    if (item.status === "projection")
        return "On the projection";
    if (item.status === "upcoming")
        return "On Upcoming";
    return "Not sent";
}
function formatCostCode(code) {
    const digits = code.replace(/\D/g, "");
    if (digits.length === 6)
        return `${digits.slice(0, 2)} ${digits.slice(2, 4)} ${digits.slice(4)}`;
    return code.trim();
}
function costCodeWithName(phase) {
    const code = formatCostCode(phase.costCode);
    const name = phase.name.trim();
    if (code && name && name !== phase.costCode.trim() && name !== code)
        return `${code} · ${name}`;
    return name || code || phase.id;
}
function shortDate(iso) {
    const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match)
        return "";
    return `${Number(match[2])}/${Number(match[3])}/${match[1]}`;
}
function gcDateKey(item) {
    return (item.startIso || item.finishIso || "").slice(0, 10);
}
function compareGcDates(a, b, dir) {
    const aKey = gcDateKey(a);
    const bKey = gcDateKey(b);
    if (!aKey && !bKey)
        return a.name.localeCompare(b.name);
    if (!aKey)
        return 1;
    if (!bKey)
        return -1;
    const byStart = aKey.localeCompare(bKey);
    if (byStart !== 0)
        return dir === "asc" ? byStart : -byStart;
    const byFinish = (a.finishIso || "").localeCompare(b.finishIso || "");
    if (byFinish !== 0)
        return dir === "asc" ? byFinish : -byFinish;
    return a.name.localeCompare(b.name);
}
function dateRange(startIso, finishIso) {
    const start = shortDate(startIso);
    const finish = shortDate(finishIso);
    if (start && finish && start !== finish)
        return `${start} – ${finish}`;
    return start || finish || "—";
}
function parseGcDay(iso) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
    if (!match)
        return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day)
        return null;
    return date;
}
/** Days from the GC start through the finish. Weekends count only when the activity includes them. Holidays are skipped. */
function gcDayCount(startIso, finishIso, includeWeekends, holidays) {
    const start = parseGcDay(startIso);
    const finish = parseGcDay(finishIso);
    if (!start && !finish)
        return null;
    const first = start && finish ? (start <= finish ? start : finish) : (start ?? finish);
    const last = start && finish ? (start <= finish ? finish : start) : first;
    const blocked = new Set(holidays.flatMap((holiday) => {
        const match = /^(\d{4}-\d{2}-\d{2})/.exec(holiday.trim());
        return match?.[1] ? [match[1]] : [];
    }));
    let count = 0;
    for (let cursor = new Date(first); cursor <= last; cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1)) {
        const weekday = cursor.getDay();
        if (!includeWeekends && (weekday === 0 || weekday === 6))
            continue;
        const month = String(cursor.getMonth() + 1).padStart(2, "0");
        const day = String(cursor.getDate()).padStart(2, "0");
        if (blocked.has(`${cursor.getFullYear()}-${month}-${day}`))
            continue;
        count += 1;
    }
    return count;
}
function FileIcon() {
    return (_jsxs("svg", { className: "gc-schedule-file-icon", viewBox: "0 0 24 24", "aria-hidden": "true", children: [_jsx("path", { d: "M7 3.5h7l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-10.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5Z", fill: "none", stroke: "currentColor", strokeWidth: "1.6" }), _jsx("path", { d: "M14 3.5V9h5.5", fill: "none", stroke: "currentColor", strokeWidth: "1.6" })] }));
}
function UpcomingIcon() {
    return (_jsxs("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", children: [_jsx("path", { d: "M7 7h8l-2.2-2.2M15 7l-2.2 2.2", fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" }), _jsx("rect", { x: "5", y: "10", width: "14", height: "9", rx: "2", fill: "none", stroke: "currentColor", strokeWidth: "1.6" })] }));
}
export function GcSchedulePanel({ billing, phases, weekStarts, projectStartIso, projectEndIso, projectId, jobNumber, saving, canEdit, gridStart, weekCount, spreadCanUndo, onSpreadPreview, onSpreadApply, onSpreadUndo, onBillingChange, onPersistQuiet, }) {
    const { user } = useAuth();
    const storedKey = JSON.stringify(billing.gcSchedule?.items ?? []);
    const [items, setItems] = useState(() => billing.gcSchedule?.items ?? []);
    const [message, setMessage] = useState(null);
    const [toast, setToast] = useState(null);
    const toastTimer = useRef(null);
    const [busyId, setBusyId] = useState(null);
    const [expandedId, setExpandedId] = useState(null);
    const [spreadOff, setSpreadOff] = useState(() => new Set());
    const [spreadRefresh, setSpreadRefresh] = useState(0);
    const [dateSort, setDateSort] = useState(null);
    const sortedItems = useMemo(() => {
        if (!dateSort)
            return items;
        return [...items].sort((a, b) => compareGcDates(a, b, dateSort));
    }, [items, dateSort]);
    useEffect(() => {
        setItems(billing.gcSchedule?.items ?? []);
        // storedKey is the saved list; local edits stay until the projection is saved again.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storedKey]);
    useEffect(() => () => {
        if (toastTimer.current != null)
            window.clearTimeout(toastTimer.current);
    }, []);
    function showToast(text) {
        setMessage(null);
        setToast(text);
        if (toastTimer.current != null)
            window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), 3200);
    }
    const saved = billing.gcSchedule;
    const busy = saving || busyId !== null;
    const allSpread = items.length > 0 && items.every((item) => !spreadOff.has(item.id));
    function setSpread(id, on) {
        setSpreadOff((current) => {
            const next = new Set(current);
            if (on)
                next.delete(id);
            else
                next.add(id);
            return next;
        });
    }
    function setAllSpread(on) {
        setSpreadOff(on ? new Set() : new Set(items.map((item) => item.id)));
    }
    const phaseById = new Map(phases.map((phase) => [phase.id, phase]));
    useEffect(() => {
        void loadCostCodeKeywords(user?.id);
    }, [user?.id]);
    async function refreshCheckedFromBudget() {
        if (busy)
            return;
        const checked = items.filter((item) => item.name.trim() && !spreadOff.has(item.id));
        if (!checked.length) {
            setMessage("Check the activities to include, then refresh from the budget.");
            return;
        }
        const budgetReady = phases.some((phase) => !phase.hidden && phase.budgetHours > 0);
        if (!budgetReady) {
            setMessage("The budget has no hours on this projection yet.");
            return;
        }
        await loadCostCodeKeywords(user?.id);
        let linked = 0;
        let kept = 0;
        let needsCode = 0;
        const next = items.map((item) => {
            if (!item.name.trim() || spreadOff.has(item.id))
                return item;
            const current = item.phaseId ? phaseById.get(item.phaseId) : undefined;
            if (current && !current.hidden) {
                kept += 1;
                return item;
            }
            const phaseId = budgetPhaseIdForActivity(phases, item.trade, item.name);
            if (!phaseId) {
                needsCode += 1;
                return item;
            }
            linked += 1;
            return { ...item, phaseId };
        });
        setSpreadRefresh((token) => token + 1);
        const linkedNote = linked === 1
            ? "Linked 1 checked activity to the budget."
            : linked > 1
                ? `Linked ${linked} checked activities to the budget.`
                : "";
        const needsNote = needsCode === 1
            ? "1 checked activity still needs a cost code."
            : needsCode > 1
                ? `${needsCode} checked activities still need a cost code.`
                : "";
        const placeNote = linked || kept ? "Place on weeks to put those hours on the grid." : "";
        const note = [linkedNote, needsNote, placeNote].filter(Boolean).join(" ");
        if (!linked) {
            setMessage(note || "Checked activities already use the budget.");
            return;
        }
        setItems(next);
        await persist(scheduleBilling(billing, next.filter((row) => row.name.trim())), note);
    }
    const spreadActivities = items.flatMap((item) => {
        const phase = item.phaseId ? phaseById.get(item.phaseId) : undefined;
        if (!item.name.trim() || !phase || phase.hidden || spreadOff.has(item.id))
            return [];
        const budgetHours = phase.budgetHours;
        if (!(item.hours > 0) && !(budgetHours > 0))
            return [];
        if (!(item.startIso || item.finishIso))
            return [];
        return [{
                id: item.id,
                phaseId: item.phaseId,
                hours: item.hours,
                budgetHours,
                startIso: item.startIso,
                endIso: item.finishIso || item.startIso,
                includeWeekends: item.includeWeekends,
            }];
    });
    function toggleExpanded(id) {
        setExpandedId((current) => (current === id ? null : id));
    }
    function patch(id, next) {
        setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...next } : item)));
    }
    function setWeekends(item, includeWeekends) {
        const nextItems = items.map((row) => (row.id === item.id ? { ...row, includeWeekends } : row));
        setItems(nextItems);
        if (!item.name.trim())
            return;
        void persist(scheduleBilling(billing, nextItems.filter((row) => row.name.trim())), includeWeekends ? "Weekends included for this activity." : "This activity stays on weekdays.");
    }
    async function persist(next, note, asToast = false) {
        onBillingChange(next);
        const ok = await onPersistQuiet(next);
        const text = ok ? note : "Could not save the GC schedule.";
        if (asToast)
            showToast(text);
        else
            setMessage(text);
        return ok;
    }
    async function prepareSchedule() {
        if (busy)
            return null;
        const cleaned = items
            .map((item) => ({ ...item, name: item.name.replace(/\s+/g, " ").trim() }))
            .filter((item) => item.name);
        const previous = new Map((billing.gcSchedule?.items ?? []).map((item) => [item.id, item]));
        const edits = cleaned.flatMap((item) => {
            if (item.status !== "upcoming")
                return [];
            const prev = previous.get(item.id);
            if (!prev || prev.status !== "upcoming")
                return [];
            const previousDate = prev.upcomingDateIso || prev.startIso || prev.finishIso;
            const previousTitle = prev.upcomingTitle || upcomingEventTitle(jobNumber, prev.name);
            const eventDate = item.startIso || item.finishIso;
            const title = upcomingEventTitle(jobNumber, item.name);
            const previousEnd = upcomingSpanEnd(previousDate, prev.finishIso);
            const endDate = upcomingSpanEnd(eventDate, item.finishIso);
            if (!previousDate || !previousTitle || !eventDate || !title)
                return [];
            if (previousDate === eventDate && previousTitle === title && previousEnd === endDate)
                return [];
            return [{
                    id: item.id,
                    previous_date: previousDate,
                    previous_title: previousTitle,
                    event_date: eventDate,
                    end_date: endDate,
                    title,
                }];
        });
        let nextItems = cleaned;
        let upcomingNote = "";
        if (edits.length && projectId) {
            setBusyId("save");
            try {
                const result = await updateUpcomingFromGcSchedule(projectId, edits);
                if (result.error) {
                    upcomingNote = `Upcoming was not updated: ${result.error}`;
                }
                else {
                    const updated = new Set(result.updatedIds);
                    nextItems = cleaned.map((item) => {
                        const edit = edits.find((row) => row.id === item.id);
                        if (!edit || !updated.has(item.id))
                            return item;
                        return { ...item, upcomingDateIso: edit.event_date, upcomingTitle: edit.title };
                    });
                    upcomingNote = result.errors[0]
                        ? `${result.errors[0].title || "An activity"}: ${result.errors[0].message}`
                        : "Upcoming was updated.";
                }
            }
            finally {
                setBusyId(null);
            }
        }
        return { items: nextItems, upcomingNote };
    }
    async function saveList() {
        const prepared = await prepareSchedule();
        if (!prepared)
            return;
        const note = prepared.upcomingNote ? `Schedule saved. ${prepared.upcomingNote}` : "Schedule saved.";
        await persist(scheduleBilling(billing, prepared.items), note);
    }
    async function placeOnWeeks(rows) {
        const prepared = await prepareSchedule();
        if (!prepared)
            return;
        await onSpreadApply(rows, prepared.items);
        setMessage(prepared.upcomingNote ? `Hours placed on the weeks. ${prepared.upcomingNote}` : "Hours placed on the weeks.");
    }
    function addRow() {
        const trade = "paint";
        const id = `manual:${crypto.randomUUID()}`;
        setItems((prev) => [
            ...prev,
            {
                id,
                activityId: "",
                name: "",
                group: "",
                block: "",
                trade,
                startIso: "",
                finishIso: "",
                hours: 0,
                phaseId: defaultPhaseId(phases, trade, ""),
                status: "open",
                upcomingDateIso: "",
                upcomingTitle: "",
                includeWeekends: false,
            },
        ]);
        setExpandedId(id);
        setMessage(null);
    }
    async function removeRow(id) {
        const nextItems = items.filter((item) => item.id !== id);
        setItems(nextItems);
        setExpandedId((current) => (current === id ? null : current));
        setSpreadOff((current) => {
            if (!current.has(id))
                return current;
            const next = new Set(current);
            next.delete(id);
            return next;
        });
        await persist(scheduleBilling(billing, nextItems.filter((item) => item.name.trim())), "Activity removed.");
    }
    async function addToUpcoming(seed) {
        if (!projectId) {
            showToast("This job has no id, so Upcoming was not updated.");
            return;
        }
        const targets = [seed];
        const ready = [];
        const problems = [];
        for (const item of targets) {
            const name = item.name.trim();
            if (!name) {
                problems.push("Name each activity before adding it to Upcoming.");
                continue;
            }
            const placement = placeGcActivity({
                activity: activityFromItem(item),
                trade: item.trade,
                phaseId: item.phaseId,
                phases,
                weekStarts,
                projectStartIso,
                projectEndIso,
            });
            const eventDate = item.startIso || item.finishIso || placement.upcomingDateIso || "";
            if (!eventDate) {
                problems.push(`${name} needs a date before it can go on Upcoming.`);
                continue;
            }
            ready.push({
                item,
                eventDate,
                endDate: upcomingSpanEnd(eventDate, item.finishIso),
                title: upcomingEventTitle(jobNumber, name),
            });
        }
        if (!ready.length) {
            showToast(problems[0] ?? "Nothing could be added to Upcoming.");
            return;
        }
        setBusyId(seed.id);
        setMessage(null);
        try {
            const result = await addUpcomingFromGcSchedule(projectId, ready.map((row) => ({ event_date: row.eventDate, end_date: row.endDate, title: row.title })));
            if (result.error) {
                showToast(result.error);
                return;
            }
            const failed = new Set(result.errors.map((row) => row.title));
            const sent = new Map(ready.filter((row) => !failed.has(row.title)).map((row) => [row.item.id, row]));
            if (!sent.size) {
                showToast(result.errors[0]?.message ?? problems[0] ?? "Upcoming was not updated.");
                return;
            }
            const nextItems = items.map((row) => {
                const match = sent.get(row.id);
                if (!match)
                    return row;
                return {
                    ...row,
                    name: match.item.name.trim(),
                    status: "upcoming",
                    upcomingDateIso: match.eventDate,
                    upcomingTitle: match.title,
                };
            });
            const note = result.errors[0]?.message ??
                problems[0] ??
                (sent.size === 1 ? "Added to Upcoming." : `Added ${sent.size} activities to Upcoming.`);
            await persist(scheduleBilling(billing, nextItems.filter((row) => row.name.trim())), note, true);
        }
        finally {
            setBusyId(null);
        }
    }
    return (_jsxs("div", { className: "gc-schedule-board", children: [_jsxs("div", { className: "gc-schedule-file", children: [_jsx(FileIcon, {}), _jsx("span", { children: saved?.fileName || "GC schedule" })] }), message ? _jsx("p", { className: "gc-schedule-done", children: message }) : null, toast
                ? createPortal(_jsx("div", { className: "gc-schedule-toast", role: "status", children: toast }), document.body)
                : null, _jsxs("div", { className: "gc-schedule-line gc-schedule-line--head", children: [canEdit ? (_jsx("input", { type: "checkbox", "aria-label": "Include every activity's hours in the spread", checked: allSpread, disabled: busy || items.length === 0, onChange: (event) => setAllSpread(event.target.checked) })) : (_jsx("span", {})), _jsx("span", { children: "Activity" }), _jsx("span", { children: "Code" }), _jsxs("button", { type: "button", className: `gc-schedule-sort${dateSort ? " is-active" : ""}`, "aria-sort": dateSort === "asc" ? "ascending" : dateSort === "desc" ? "descending" : "none", onClick: () => setDateSort((current) => (current === "asc" ? "desc" : "asc")), children: ["GC dates", dateSort ? _jsx("span", { "aria-hidden": "true", children: dateSort === "asc" ? "▲" : "▼" }) : null] }), _jsx("span", { children: "Sent to" })] }), items.length === 0 ? (_jsx("p", { className: "muted small gc-schedule-empty", children: "No GC schedule is stored on this projection yet." })) : (sortedItems.map((item) => {
                const tradePhases = phasesForTrade(phases, item.trade);
                const phase = tradePhases.find((row) => row.id === item.phaseId);
                const code = phase ? formatCostCode(phase.costCode) : "";
                const days = gcDayCount(item.startIso, item.finishIso, item.includeWeekends, billing.holidays);
                const weekendWork = !item.includeWeekends && rangeIsWeekendOnly(item.startIso, item.finishIso || item.startIso);
                const open = expandedId === item.id;
                return (_jsxs("article", { className: `gc-schedule-row${open ? " is-open" : ""}`, children: [_jsxs("div", { className: "gc-schedule-line", children: [canEdit ? (_jsx("input", { type: "checkbox", "aria-label": `Include ${item.name || "activity"} hours in the spread`, checked: !spreadOff.has(item.id), disabled: busy, onChange: (event) => setSpread(item.id, event.target.checked) })) : (_jsx("span", {})), _jsx("button", { type: "button", className: "gc-schedule-activity", "aria-expanded": open, onClick: () => toggleExpanded(item.id), children: _jsx("span", { className: "gc-schedule-activity-name", children: item.name || "Untitled activity" }) }), _jsx("span", { className: "gc-schedule-trade-code", children: code || "—" }), _jsxs("span", { className: "gc-schedule-dates", title: weekendWork
                                        ? "These GC dates fall on a weekend. The spread skips them until Include weekends is on."
                                        : days == null
                                            ? undefined
                                            : item.includeWeekends
                                                ? "Days in the GC dates, including weekends. Holidays are not counted."
                                                : "Weekdays in the GC dates. Holidays are not counted.", children: [dateRange(item.startIso, item.finishIso), item.includeWeekends ? _jsx("span", { className: "gc-schedule-weekend", children: "W/E" }) : null, weekendWork ? _jsx("span", { className: "gc-schedule-weekend-hint", children: "W/E" }) : null, days != null ? (_jsxs("span", { className: "gc-schedule-day-count", children: ["(", days, ")"] })) : null] }), _jsxs("span", { className: "gc-schedule-sent", children: [canEdit ? (_jsx("button", { type: "button", className: `gc-schedule-icon${item.status === "upcoming" ? " is-on" : ""}`, "aria-label": `Add ${item.name || "activity"} to Upcoming`, title: item.status === "upcoming" ? "On Upcoming" : "Add to Upcoming", disabled: busy, onClick: () => void addToUpcoming(item), children: _jsx(UpcomingIcon, {}) })) : (_jsx("span", { className: "muted small", children: statusLabel(item) })), _jsx("button", { type: "button", className: `gc-schedule-icon gc-schedule-chevron${open ? " is-open" : ""}`, "aria-label": open ? "Hide details" : "Edit details", title: open ? "Hide details" : "Edit details", onClick: () => toggleExpanded(item.id), children: _jsx("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", children: _jsx("path", { d: "M6 9l6 6 6-6", fill: "none", stroke: "currentColor", strokeWidth: "1.8", strokeLinecap: "round" }) }) })] })] }), open ? (_jsxs("div", { className: "gc-schedule-detail", children: [_jsxs("label", { className: "gc-schedule-name", children: [_jsx("span", { className: "gc-schedule-field-label", children: "Activity name" }), canEdit ? (_jsx("input", { value: item.name, disabled: busy, onChange: (event) => patch(item.id, { name: event.target.value }) })) : (_jsx("span", { children: item.name || "—" }))] }), _jsxs("div", { className: "gc-schedule-detail-fields", children: [_jsxs("label", { className: "gc-schedule-start", children: [_jsx("span", { className: "gc-schedule-field-label", children: "Start" }), canEdit ? (_jsx(DateInput, { value: item.startIso, disabled: busy, onChange: (value) => patch(item.id, { startIso: toIsoDateValue(value) }) })) : (_jsx("span", { children: item.startIso ? shortDate(item.startIso) : "—" }))] }), _jsxs("label", { className: "gc-schedule-finish", children: [_jsx("span", { className: "gc-schedule-field-label", children: "Finish" }), canEdit ? (_jsx(DateInput, { value: item.finishIso, disabled: busy, onChange: (value) => patch(item.id, { finishIso: toIsoDateValue(value) }) })) : (_jsx("span", { children: item.finishIso ? shortDate(item.finishIso) : "—" }))] }), _jsxs("label", { className: "gc-schedule-trade", children: [_jsx("span", { className: "gc-schedule-field-label", children: "Trade" }), canEdit ? (_jsxs("select", { "aria-label": `Trade for ${item.name || "activity"}`, value: item.trade, disabled: busy, onChange: (event) => {
                                                        const trade = event.target.value;
                                                        patch(item.id, { trade, phaseId: defaultPhaseId(phases, trade, item.name) });
                                                    }, children: [_jsx("option", { value: "paint", children: "Paint" }), _jsx("option", { value: "wallcovering", children: "Wallcovering" })] })) : (_jsx("span", { children: item.trade === "wallcovering" ? "Wallcovering" : "Paint" }))] }), _jsxs("label", { className: "gc-schedule-code", children: [_jsx("span", { className: "gc-schedule-field-label", children: "Cost code" }), canEdit && tradePhases.length > 0 ? (_jsxs("select", { "aria-label": `Cost code for ${item.name || "activity"}`, value: phase?.id ?? "", disabled: busy, onChange: (event) => patch(item.id, { phaseId: event.target.value }), children: [_jsx("option", { value: "", children: "Choose a cost code" }), tradePhases.map((row) => (_jsx("option", { value: row.id, children: costCodeWithName(row) }, row.id)))] })) : (_jsx("span", { children: phase ? costCodeWithName(phase) : "—" }))] }), _jsxs("label", { className: "gc-schedule-hours", children: [_jsx("span", { className: "gc-schedule-field-label", children: "Hours" }), canEdit ? (_jsx("input", { className: "gc-schedule-hour-box", type: "number", min: 0, step: 1, placeholder: "0", "aria-label": `Hours to spread for ${item.name || "activity"}`, value: item.hours || "", disabled: busy, onChange: (event) => {
                                                        const raw = event.target.value;
                                                        const n = Number(raw);
                                                        if (raw.trim() === "")
                                                            patch(item.id, { hours: 0 });
                                                        else if (Number.isFinite(n) && n >= 0)
                                                            patch(item.id, { hours: Math.round(n) });
                                                    } })) : (_jsx("span", { className: "gc-schedule-hour-box is-readonly", children: item.hours || "—" }))] })] }), _jsxs("div", { className: "gc-schedule-detail-bar", children: [item.activityId ? _jsx("span", { className: "gc-schedule-id-chip", children: item.activityId }) : null, days != null ? (_jsx("span", { className: "gc-schedule-day-pill", children: days === 1 ? "1 day" : `${days} days` })) : null, canEdit ? (_jsx(FlagSwitch, { label: "Include weekends", tone: "accent", checked: item.includeWeekends, disabled: busy, onChange: (on) => setWeekends(item, on) })) : (_jsx("span", { children: item.includeWeekends ? "Includes weekends" : "Weekdays" })), canEdit ? (_jsx("button", { type: "button", className: "gc-schedule-remove", disabled: busy, onClick: () => void removeRow(item.id), children: "Remove" })) : null] })] })) : null] }, item.id));
            })), canEdit ? (_jsxs("div", { className: "gc-schedule-footer", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: busy, onClick: addRow, children: "+ Add activity" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: busy, onClick: () => void saveList(), children: saving ? "Saving…" : "Save schedule" })] })) : null, canEdit && weekCount > 0 ? (_jsx(SpreadBudgetHours, { activities: spreadActivities, gridStart: gridStart, weekCount: weekCount, holidays: billing.holidays, saving: busy, canUndo: spreadCanUndo, refreshToken: spreadRefresh, onRefresh: () => void refreshCheckedFromBudget(), onPreview: onSpreadPreview, onApply: (rows) => void placeOnWeeks(rows), onUndo: onSpreadUndo })) : null] }));
}
