import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { loadCostCodeKeywords } from "../../lib/costCodeKeywordSettings";
import { addGcHours, defaultPhaseId, gcProjectionAdds, phasesForTrade, placeGcActivity, upcomingEventTitle, upcomingSpanEnd, } from "../../lib/gcSchedulePlacement";
import { addUpcomingFromGcSchedule } from "../../lib/gcScheduleUpcoming";
import { formatJobDateLabel } from "../../lib/manpowerCalendar";
import { phaseDisplayLabel, } from "../../types/projectBilling";
function parseHours(raw) {
    const n = Number(raw);
    if (!Number.isFinite(n) || n <= 0)
        return 0;
    return Math.round(n * 10) / 10;
}
function dateLabel(iso) {
    if (!iso)
        return "No date";
    return formatJobDateLabel(iso) ?? iso;
}
export function GcScheduleImport({ billing, phases, weekStarts, projectStartIso, projectEndIso, projectId, jobNumber, saving, onBillingChange, onPersistQuiet, onStored, launch = 0, hideButton = false, }) {
    const { user } = useAuth();
    const titleId = useId();
    const inputRef = useRef(null);
    const [open, setOpen] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [reading, setReading] = useState(false);
    const [readingLabel, setReadingLabel] = useState("Reading schedule…");
    const [applying, setApplying] = useState(false);
    const [error, setError] = useState(null);
    const [parsed, setParsed] = useState(null);
    const [drafts, setDrafts] = useState({});
    const [doneLines, setDoneLines] = useState(null);
    const busy = reading || applying || saving;
    useEffect(() => {
        if (!open)
            return;
        function onKey(event) {
            if (event.key === "Escape" && !busy)
                setOpen(false);
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [busy, open]);
    const rows = useMemo(() => {
        if (!parsed)
            return [];
        return parsed.activities.map((activity) => {
            const draft = drafts[activity.key];
            const placement = placeGcActivity({
                activity,
                trade: draft?.trade ?? activity.trade,
                phaseId: draft?.phaseId ?? "",
                phases,
                weekStarts,
                projectStartIso,
                projectEndIso,
            });
            return { activity, draft, placement };
        });
    }, [drafts, parsed, phases, projectEndIso, projectStartIso, weekStarts]);
    const usable = rows.filter((row) => row.draft && !row.placement.blocked);
    const chosen = usable.filter((row) => row.draft.use);
    const projectionCount = chosen.filter((row) => row.placement.destination === "projection").length;
    const upcomingCount = chosen.filter((row) => row.placement.destination === "upcoming").length;
    function resetFile() {
        setParsed(null);
        setDrafts({});
        setDoneLines(null);
        setError(null);
    }
    function close() {
        if (busy)
            return;
        setOpen(false);
    }
    function openFresh() {
        resetFile();
        setOpen(true);
    }
    useEffect(() => {
        if (!launch)
            return;
        openFresh();
        // launch is the only signal. openFresh resets the dialog for that open.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [launch]);
    function draftsFor(result) {
        const next = {};
        for (const activity of result.activities) {
            const phaseId = defaultPhaseId(phases, activity.trade, activity.name);
            next[activity.key] = {
                use: false,
                hours: activity.suggestedHours > 0 ? String(activity.suggestedHours) : "",
                trade: activity.trade,
                phaseId,
            };
        }
        return next;
    }
    useEffect(() => {
        void loadCostCodeKeywords(user?.id);
    }, [user?.id]);
    async function readFile(file) {
        setReading(true);
        setReadingLabel("Reading schedule…");
        setError(null);
        setDoneLines(null);
        const keywordsReady = loadCostCodeKeywords(user?.id);
        const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
        try {
            const { parseGcScheduleFile } = await import("../../lib/gcScheduleImport");
            let result = await parseGcScheduleFile(file);
            if (isPdf && result.activities.length === 0) {
                setReadingLabel("No activities in the text. Reading the pages with AI…");
                const { extractGcScheduleWithAi } = await import("../../lib/gcScheduleAi");
                result = await extractGcScheduleWithAi(file);
            }
            await keywordsReady;
            setParsed(result);
            setDrafts(draftsFor(result));
        }
        catch (err) {
            const message = err instanceof Error ? err.message : "Could not read that schedule.";
            if (isPdf && /no selectable text/i.test(message)) {
                try {
                    setReadingLabel("This PDF has no selectable text. Reading it with AI…");
                    const { extractGcScheduleWithAi } = await import("../../lib/gcScheduleAi");
                    const result = await extractGcScheduleWithAi(file);
                    await keywordsReady;
                    setParsed(result);
                    setDrafts(draftsFor(result));
                    setError(null);
                }
                catch (aiErr) {
                    setParsed(null);
                    setDrafts({});
                    setError(aiErr instanceof Error ? aiErr.message : message);
                }
            }
            else {
                setParsed(null);
                setDrafts({});
                setError(message);
            }
        }
        finally {
            setReading(false);
        }
    }
    function setDraft(key, patch) {
        setDrafts((prev) => {
            const current = prev[key];
            if (!current)
                return prev;
            return { ...prev, [key]: { ...current, ...patch } };
        });
    }
    function setTrade(activity, trade) {
        setDraft(activity.key, {
            trade,
            phaseId: defaultPhaseId(phases, trade, activity.name),
        });
    }
    function setAll(use) {
        setDrafts((prev) => {
            const next = { ...prev };
            for (const row of rows) {
                if (row.placement.blocked || !next[row.activity.key])
                    continue;
                next[row.activity.key] = { ...next[row.activity.key], use };
            }
            return next;
        });
    }
    function savedSchedule(projectionSaved, upcomingFailed, upcomingSent, leaveUnset = false) {
        const manual = (billing.gcSchedule?.items ?? []).filter((item) => item.id.startsWith("manual:"));
        const imported = rows.flatMap((row, index) => {
            const draft = row.draft;
            if (!draft?.use || row.placement.blocked)
                return [];
            const hours = leaveUnset ? 0 : parseHours(draft.hours);
            const used = !leaveUnset;
            const title = upcomingEventTitle(jobNumber, row.activity.name);
            let status = "open";
            if (used && row.placement.destination === "projection" && hours > 0 && projectionSaved) {
                status = "projection";
            }
            else if (used &&
                row.placement.destination === "upcoming" &&
                upcomingSent &&
                !upcomingFailed.has(title)) {
                status = "upcoming";
            }
            return {
                id: `gc:${index}:${row.activity.activityId || row.activity.key}`.slice(0, 180),
                activityId: row.activity.activityId,
                name: row.activity.name,
                group: row.activity.group,
                block: row.activity.block,
                trade: draft?.trade ?? row.activity.trade,
                startIso: row.activity.startIso ?? "",
                finishIso: row.activity.finishIso ?? "",
                hours,
                phaseId: leaveUnset ? "" : row.placement.phaseId,
                status,
                upcomingDateIso: status === "upcoming" ? row.placement.upcomingDateIso ?? "" : "",
                upcomingTitle: status === "upcoming" ? title : "",
                includeWeekends: false,
            };
        });
        return {
            fileName: parsed?.sourceLabel ?? "",
            importedAt: new Date().toISOString(),
            items: [...imported, ...manual],
        };
    }
    async function apply() {
        if (!parsed || applying)
            return;
        const projectionAdds = chosen.flatMap((row) => {
            if (row.placement.destination !== "projection" || !row.placement.phaseId)
                return [];
            return gcProjectionAdds({
                phaseId: row.placement.phaseId,
                hours: parseHours(row.draft.hours),
                weeks: row.placement.projectionWeeks,
                startIso: row.activity.startIso,
                finishIso: row.activity.finishIso,
                holidays: billing.holidays,
            });
        });
        const upcomingItems = chosen.flatMap((row) => {
            if (row.placement.destination !== "upcoming" || !row.placement.upcomingDateIso)
                return [];
            return [
                {
                    event_date: row.placement.upcomingDateIso,
                    end_date: upcomingSpanEnd(row.placement.upcomingDateIso, row.activity.finishIso),
                    title: upcomingEventTitle(jobNumber, row.activity.name),
                },
            ];
        });
        const placedOnProjection = chosen.some((row) => row.placement.destination === "projection" && row.placement.phaseId);
        if (!projectionAdds.length && !upcomingItems.length && !placedOnProjection)
            return;
        setApplying(true);
        setError(null);
        const lines = [];
        try {
            let cells = billing.manpowerCells;
            let projectionSaved = false;
            if (projectionAdds.length) {
                cells = addGcHours(cells, projectionAdds);
                projectionSaved = true;
                const activityCount = chosen.filter((row) => row.placement.destination === "projection" && parseHours(row.draft.hours) > 0).length;
                lines.push(activityCount === 1
                    ? "Added hours for 1 activity on the projection."
                    : `Added hours for ${activityCount} activities on the projection.`);
            }
            let upcomingFailed = new Set();
            let upcomingSent = false;
            const draftNext = {
                ...billing,
                manpowerCells: cells,
                gcSchedule: savedSchedule(projectionSaved, upcomingFailed, false),
            };
            onBillingChange(draftNext);
            const draftSaved = await onPersistQuiet(draftNext);
            if (!draftSaved) {
                setError("Could not save the projection.");
                return;
            }
            onStored?.();
            if (upcomingItems.length && !projectId) {
                setError("The schedule is saved on this projection. This job has no id, so Upcoming was not updated.");
                setDoneLines(lines);
                return;
            }
            if (upcomingItems.length) {
                const result = await addUpcomingFromGcSchedule(projectId, upcomingItems);
                if (result.error) {
                    setError(lines.length
                        ? `The schedule is saved. Upcoming could not be updated: ${result.error}`
                        : result.error);
                    setDoneLines(lines);
                    return;
                }
                upcomingSent = true;
                upcomingFailed = new Set(result.errors.map((item) => item.title));
                if (result.added > 0) {
                    lines.push(result.added === 1 ? "Added 1 activity to Upcoming." : `Added ${result.added} activities to Upcoming.`);
                }
                for (const item of result.errors) {
                    lines.push(`${item.title || "Activity"}: ${item.message}`);
                }
                const next = {
                    ...draftNext,
                    gcSchedule: savedSchedule(projectionSaved, upcomingFailed, upcomingSent),
                };
                onBillingChange(next);
                const marked = await onPersistQuiet(next);
                if (!marked) {
                    setError("Upcoming was updated, but the stored schedule status did not save.");
                    setDoneLines(lines);
                    return;
                }
            }
            lines.push("The GC schedule is stored on this projection.");
            setDoneLines(lines);
        }
        finally {
            setApplying(false);
        }
    }
    return (_jsxs(_Fragment, { children: [hideButton ? null : (_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: openFresh, disabled: saving, children: "Import GC schedule" })), open ? (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: close, children: _jsxs("div", { className: "modal card stack gc-schedule-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, onClick: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsx("h2", { id: titleId, className: "billing-card-title", children: "Import GC schedule" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: close, disabled: busy, children: "Close" })] }), error ? _jsx("div", { className: "banner banner-error", children: error }) : null, doneLines ? (_jsxs("div", { className: "stack", children: [doneLines.map((line) => (_jsx("p", { className: "gc-schedule-done", children: line }, line))), _jsx("div", { className: "row gap", children: _jsx("button", { type: "button", className: "btn btn-primary btn-small", onClick: close, children: "Done" }) })] })) : !parsed ? (_jsxs("div", { className: `gc-schedule-drop${dragOver ? " is-drag" : ""}`, onDragOver: (event) => {
                                event.preventDefault();
                                setDragOver(true);
                            }, onDragLeave: () => setDragOver(false), onDrop: (event) => {
                                event.preventDefault();
                                setDragOver(false);
                                const file = event.dataTransfer.files[0];
                                if (file)
                                    void readFile(file);
                            }, children: [_jsx("p", { className: "gc-schedule-drop-title", children: reading ? readingLabel : "Drop the GC schedule here" }), _jsx("p", { className: "muted small", children: "PDF, Excel, CSV, or P6. Scanned PDFs are read with AI." }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: reading, onClick: () => inputRef.current?.click(), children: "Choose file" }), _jsx("input", { ref: inputRef, type: "file", accept: ".pdf,.xlsx,.xlsm,.xls,.csv,.xer,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv", hidden: true, onChange: (event) => {
                                        const file = event.target.files?.[0];
                                        event.target.value = "";
                                        if (file)
                                            void readFile(file);
                                    } })] })) : parsed.activities.length === 0 ? (_jsxs("div", { className: "stack", children: [_jsxs("p", { children: ["No paint or wallcovering activities found in ", parsed.sourceLabel, ". Scanned ", parsed.scanned, " rows."] }), _jsx("p", { className: "muted small", children: "Activity names need words like paint, painting, primer, or wallcovering." }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: resetFile, children: "Try another file" })] })) : (_jsxs("div", { className: "stack", children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsxs("p", { className: "muted small", children: ["Found ", parsed.activities.length, " in ", parsed.sourceLabel, " \u00B7 scanned ", parsed.scanned, " rows"] }), _jsxs("span", { className: "row gap", children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: () => setAll(true), children: "Use all" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: () => setAll(false), children: "Use none" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: resetFile, children: "Different file" })] })] }), _jsx("div", { className: "gc-schedule-scroll", children: _jsxs("table", { className: "gc-schedule-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Use" }), _jsx("th", { children: "Activity" }), _jsx("th", { children: "Trade" }), _jsx("th", { children: "GC dates" }), _jsx("th", { children: "Where it goes" })] }) }), _jsx("tbody", { children: rows.map(({ activity, draft, placement }) => {
                                                    if (!draft)
                                                        return null;
                                                    const tradePhases = phasesForTrade(phases, draft.trade);
                                                    return (_jsxs("tr", { className: placement.blocked ? "is-blocked" : undefined, children: [_jsx("td", { children: _jsx("input", { type: "checkbox", "aria-label": `Use ${activity.name}`, checked: draft.use && !placement.blocked, disabled: placement.blocked || applying, onChange: (event) => setDraft(activity.key, { use: event.target.checked }) }) }), _jsxs("td", { children: [_jsx("span", { className: "gc-schedule-name", children: activity.name }), activity.activityId ? (_jsx("span", { className: "muted small gc-schedule-id", children: activity.activityId })) : null, activity.alsoPaint ? (_jsx("span", { className: "muted small gc-schedule-id", children: "Also mentions paint" })) : null] }), _jsx("td", { children: _jsxs("select", { "aria-label": `Trade for ${activity.name}`, value: draft.trade, disabled: applying, onChange: (event) => setTrade(activity, event.target.value), children: [_jsx("option", { value: "paint", children: "Paint" }), _jsx("option", { value: "wallcovering", children: "Wallcovering" })] }) }), _jsxs("td", { children: [_jsx("span", { children: dateLabel(activity.startIso) }), activity.finishIso && activity.finishIso !== activity.startIso ? (_jsxs("span", { className: "muted small gc-schedule-id", children: ["through ", dateLabel(activity.finishIso)] })) : null, activity.durationLabel ? (_jsx("span", { className: "muted small gc-schedule-id", children: activity.durationLabel })) : null] }), _jsx("td", { children: placement.destination === "projection" && tradePhases.length > 0 ? (_jsx("select", { "aria-label": `Cost code for ${activity.name}`, value: draft.phaseId, disabled: applying, onChange: (event) => setDraft(activity.key, { phaseId: event.target.value }), children: tradePhases.map((phase) => (_jsx("option", { value: phase.id, children: phaseDisplayLabel(phase) }, phase.id))) })) : null })] }, activity.key));
                                                }) })] }) }), _jsxs("div", { className: "row-between wrap gap", children: [_jsx("p", { className: "muted small", children: `${projectionCount} to the projection · ${upcomingCount} to Upcoming` }), _jsx("button", { type: "button", className: "btn btn-primary btn-small", disabled: busy ||
                                                chosen.length === 0 ||
                                                (projectionCount === 0 && upcomingCount === 0), onClick: () => void apply(), children: applying ? "Saving…" : "Use selected" })] })] }))] }) })) : null] }));
}
