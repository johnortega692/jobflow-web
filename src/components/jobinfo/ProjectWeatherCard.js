import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { TODAY_DONE_NOTE, WORK_WINDOW, dailyOutlook, defaultOutlookIndex, driestChartHour, hourLabel, hourTick, hourlyChartHours, isWorkWindowOver, todayWindow, } from "../../lib/projectWeatherDisplay";
const VERDICT_LABEL = { go: "Go", partial: "Partial", nogo: "No-go" };
function formatTemp(value) {
    return value == null ? "—" : `${Math.round(value)}°`;
}
function formatPercent(value) {
    return value == null ? "—" : `${Math.round(value)}%`;
}
function nwsUpdatedLabel(fetchedAt, nowMs) {
    const fetched = Date.parse(fetchedAt);
    const minutes = Number.isFinite(fetched) ? Math.max(0, Math.round((nowMs - fetched) / 60000)) : 0;
    return `NWS · updated ${minutes} min ago`;
}
function windValue(mph, dir) {
    if (mph == null && !dir)
        return "—";
    const speed = mph == null ? "—" : `${Math.round(mph)} mph`;
    return dir ? `${speed} ${dir}` : speed;
}
function dayName(day, isToday) {
    return isToday ? "Today" : day.label;
}
function chanceTone(probability) {
    if (probability == null)
        return "empty";
    if (probability >= WORK_WINDOW.rainLikely)
        return "rain";
    if (probability >= WORK_WINDOW.goMax)
        return "watch";
    return "go";
}
function barTone(hour, probability) {
    const inside = hour >= WORK_WINDOW.windowStart && hour < WORK_WINDOW.windowEnd;
    if (!inside)
        return "outside";
    return chanceTone(probability);
}
function windowSlots(day) {
    return Array.from({ length: WORK_WINDOW.windowEnd - WORK_WINDOW.windowStart }, (_, index) => {
        const hour = WORK_WINDOW.windowStart + index;
        const found = day.hours?.find((item) => item.hour === hour);
        return { hour, precipProb: found ? found.precipProb : null };
    });
}
function rowCall(day, isToday, now) {
    if (!isToday)
        return { done: false, windowMax: day.windowMax, verdict: day.verdict };
    const view = todayWindow(day, now);
    if (view.kind === "done")
        return { done: true, windowMax: null, verdict: null };
    return { done: false, windowMax: view.score.windowMax, verdict: view.score.verdict };
}
function initialExpanded(days, now) {
    if (!days.length)
        return null;
    const index = defaultOutlookIndex(days, now);
    const day = days[index];
    if (!day || (index === 0 && isWorkWindowOver(now)))
        return null;
    if (day.verdict === "partial" || day.verdict === "nogo")
        return index;
    return null;
}
function WarningIcon() {
    return (_jsxs("svg", { className: "job-weather-alert-icon", width: "14", height: "14", viewBox: "0 0 16 16", "aria-hidden": "true", children: [_jsx("path", { d: "M8 1.8 14.6 13.4H1.4L8 1.8z", fill: "none", stroke: "currentColor", strokeWidth: "1.4", strokeLinejoin: "round" }), _jsx("path", { d: "M8 6.2v3.2", stroke: "currentColor", strokeWidth: "1.4", strokeLinecap: "round" }), _jsx("circle", { cx: "8", cy: "11.3", r: "0.7", fill: "currentColor" })] }));
}
function Chevron({ open }) {
    return (_jsx("svg", { className: "job-weather-chevron", width: "16", height: "16", viewBox: "0 0 16 16", "aria-hidden": "true", children: _jsx("path", { d: open ? "M3.5 10.5 8 6l4.5 4.5" : "M3.5 5.5 8 10l4.5-4.5", fill: "none", stroke: "currentColor", strokeWidth: "1.6", strokeLinecap: "round", strokeLinejoin: "round" }) }));
}
function VerdictChip({ verdict }) {
    return _jsx("span", { className: `job-weather-verdict job-weather-verdict--${verdict}`, children: VERDICT_LABEL[verdict] });
}
function MiniStrip({ day, done }) {
    if (done || !day.hours?.length)
        return _jsx("span", { className: "job-weather-dash", children: "\u2014" });
    return (_jsx("span", { className: "job-weather-mini", "aria-hidden": "true", children: windowSlots(day).map((slot) => {
            const scale = slot.precipProb == null ? 0 : Math.max(0, Math.min(100, slot.precipProb));
            const height = Math.max(3, Math.round((scale / 100) * 18));
            return (_jsx("span", { className: `job-weather-mini-bar job-weather-mini-bar--${chanceTone(slot.precipProb)}`, style: { height: `${height}px` } }, slot.hour));
        }) }));
}
function DayDetail({ day, isToday }) {
    const name = dayName(day, isToday);
    const stored = day.hours ?? [];
    const hours = stored.length
        ? Array.from({ length: 13 }, (_, index) => {
            const hour = index + 5;
            const found = stored.find((item) => item.hour === hour);
            return { hour, precipProb: found ? found.precipProb : null };
        })
        : [];
    const timing = day.firstRainHour == null ? "None above 40%" : `First 40%+ at ${hourLabel(day.firstRainHour)}`;
    const rain = day.qpfIn == null ? "n/a" : day.qpfIn.toFixed(2);
    return (_jsxs("div", { className: "job-weather-detail", id: "job-weather-detail", role: "region", "aria-label": `${name} work window`, children: [_jsx("p", { className: "job-weather-detail-note", children: day.note }), hours.length ? (_jsxs("div", { className: "job-weather-bars", role: "img", "aria-label": hours
                    .map((hour) => `${hourLabel(hour.hour)} ${hour.precipProb == null ? "unknown" : `${Math.round(hour.precipProb)} percent`}`)
                    .join(", "), children: [_jsx("div", { className: "job-weather-bars-band", "aria-hidden": "true" }), hours.map((hour) => {
                        const tone = barTone(hour.hour, hour.precipProb);
                        const height = hour.precipProb == null ? 0 : Math.max(0, Math.min(100, hour.precipProb));
                        return (_jsxs("div", { className: `job-weather-bar job-weather-bar--${tone}`, children: [_jsx("span", { className: "job-weather-bar-pct", children: hour.precipProb == null ? "—" : `${Math.round(hour.precipProb)}` }), _jsx("span", { className: "job-weather-bar-track", children: _jsx("span", { style: { height: `${height}%` } }) }), _jsx("span", { className: "job-weather-bar-hour", children: hourTick(hour.hour) })] }, hour.hour));
                    })] })) : null, _jsxs("div", { className: "job-weather-detail-facts", children: [_jsxs("div", { children: [_jsx("span", { className: "job-weather-fact-label", children: "Rain timing" }), _jsx("span", { className: "job-weather-fact-value", children: day.verdict ? timing : "Timing not available" })] }), _jsxs("div", { children: [_jsx("span", { className: "job-weather-fact-label", children: "Expected rain" }), _jsx("span", { className: "job-weather-fact-value", children: rain })] }), _jsxs("div", { children: [_jsx("span", { className: "job-weather-fact-label", children: "Decide by" }), _jsx("span", { className: "job-weather-fact-value", children: isToday ? "4:30 AM check" : "3 PM day before" })] })] })] }));
}
export function ProjectWeatherCard({ projectId }) {
    const [row, setRow] = useState(null);
    const [loaded, setLoaded] = useState(false);
    const [nowMs, setNowMs] = useState(() => Date.now());
    const [pickedDay, setPickedDay] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setLoaded(false);
        setRow(null);
        void supabase
            .from("job_weather")
            .select("fetched_at, raining_now, precip_prob_next_hours, next_rain_at, daily, alert_text, temp_now, wind_mph, wind_dir, condition_now, hourly_times")
            .eq("project_id", projectId)
            .maybeSingle()
            .then(({ data, error }) => {
            if (cancelled)
                return;
            if (error || !data)
                setRow(null);
            else {
                setRow({
                    fetched_at: data.fetched_at,
                    raining_now: data.raining_now,
                    precip_prob_next_hours: data.precip_prob_next_hours,
                    next_rain_at: data.next_rain_at,
                    daily: data.daily,
                    alert_text: data.alert_text,
                    temp_now: data.temp_now,
                    wind_mph: data.wind_mph,
                    wind_dir: data.wind_dir,
                    condition_now: data.condition_now,
                    hourly_times: data.hourly_times,
                });
            }
            setLoaded(true);
        });
        return () => {
            cancelled = true;
        };
    }, [projectId]);
    useEffect(() => {
        setPickedDay(null);
    }, [projectId, row?.fetched_at]);
    useEffect(() => {
        const timer = window.setInterval(() => setNowMs(Date.now()), 60_000);
        return () => window.clearInterval(timer);
    }, []);
    const now = new Date(nowMs);
    const days = dailyOutlook(row?.daily);
    const fallback = initialExpanded(days, now);
    const expandedIndex = pickedDay == null ? fallback : pickedDay < 0 || pickedDay >= days.length ? null : pickedDay;
    const hours = hourlyChartHours(row?.precip_prob_next_hours, row?.hourly_times);
    const driest = driestChartHour(hours);
    const driestText = driest
        ? `${Math.round(driest.probability)}%${driest.clockLabel ? ` at ${driest.clockLabel}` : ""}`
        : "—";
    const alert = row?.alert_text?.trim() ?? "";
    const condition = row?.condition_now?.trim() ?? "";
    return (_jsx("section", { className: "job-weather-card", "aria-label": "Weather", children: !loaded ? (_jsx("p", { className: "job-weather-empty", children: "Loading weather\u2026" })) : !row ? (_jsx("p", { className: "job-weather-empty", children: "Weather loads within 15 minutes" })) : (_jsxs(_Fragment, { children: [alert ? (_jsxs("div", { className: "job-weather-alert", children: [_jsx(WarningIcon, {}), _jsx("p", { title: alert, children: alert })] })) : null, _jsxs("div", { className: "job-weather-body", children: [_jsxs("div", { className: "job-weather-now", children: [_jsx("p", { className: "job-weather-now-temp", children: row.temp_now == null ? "—" : `${Math.round(row.temp_now)}°` }), _jsxs("div", { className: "job-weather-now-item", children: [_jsx("p", { className: "job-weather-now-kicker", children: "Now" }), _jsx("p", { className: "job-weather-now-value", children: condition || "—" })] }), _jsxs("div", { className: "job-weather-now-item", children: [_jsx("p", { className: "job-weather-now-kicker", children: "Wind" }), _jsx("p", { className: "job-weather-now-value", children: windValue(row.wind_mph, row.wind_dir) })] }), _jsxs("div", { className: "job-weather-now-item", children: [_jsx("p", { className: "job-weather-now-kicker", children: "Driest hour" }), _jsx("p", { className: "job-weather-now-value", children: driestText })] })] }), _jsxs("div", { className: "job-weather-list", children: [_jsxs("div", { className: "job-weather-list-head", children: [_jsx("span", { children: "Day" }), _jsx("span", { className: "job-weather-col-forecast", children: "Forecast" }), _jsx("span", { className: "job-weather-col-temps", children: "Hi / Lo" }), _jsx("span", { children: "6a - 3p" }), _jsx("span", { className: "job-weather-max", children: "Max" }), _jsx("span", { children: "Call" }), _jsx("span", {})] }), days.map((day, index) => {
                                    const isToday = index === 0;
                                    const open = index === expandedIndex;
                                    const call = rowCall(day, isToday, now);
                                    const detail = isToday && isWorkWindowOver(now) ? { ...day, note: TODAY_DONE_NOTE } : day;
                                    return (_jsxs("div", { className: `job-weather-entry${open ? " job-weather-entry--open" : ""}`, children: [_jsxs("button", { type: "button", className: "job-weather-row", "aria-expanded": open, onClick: () => setPickedDay(open ? -1 : index), children: [_jsx("span", { className: "job-weather-dayname", children: dayName(day, isToday) }), _jsx("span", { className: "job-weather-forecast job-weather-col-forecast", title: day.shortForecast, children: day.shortForecast || "—" }), _jsxs("span", { className: "job-weather-hilo job-weather-col-temps", children: [_jsx("span", { children: formatTemp(day.hi) }), _jsx("span", { "aria-hidden": "true", children: " / " }), _jsx("span", { className: "job-weather-hilo-lo", children: formatTemp(day.lo) })] }), _jsx(MiniStrip, { day: day, done: call.done }), _jsx("span", { className: "job-weather-max", children: call.done ? "–" : formatPercent(call.windowMax) }), _jsx("span", { className: "job-weather-call", children: call.done ? (_jsx("span", { className: "job-weather-verdict job-weather-verdict--done", children: "Done" })) : call.verdict ? (_jsx(VerdictChip, { verdict: call.verdict })) : null }), _jsx(Chevron, { open: open })] }), open ? _jsx(DayDetail, { day: detail, isToday: isToday }) : null] }, `${day.label}-${index}`));
                                })] }), _jsxs("div", { className: "job-weather-footer", children: [_jsxs("p", { className: "job-weather-legend", children: [_jsxs("span", { children: [_jsx("i", { className: "job-weather-swatch job-weather-swatch--go", "aria-hidden": "true" }), "Under ", WORK_WINDOW.goMax, "%"] }), _jsxs("span", { children: [_jsx("i", { className: "job-weather-swatch job-weather-swatch--watch", "aria-hidden": "true" }), WORK_WINDOW.goMax, "\u2013", WORK_WINDOW.rainLikely - 1, "%"] }), _jsxs("span", { children: [_jsx("i", { className: "job-weather-swatch job-weather-swatch--rain", "aria-hidden": "true" }), WORK_WINDOW.rainLikely, "%+"] })] }), _jsx("p", { className: "job-weather-updated", children: nwsUpdatedLabel(row.fetched_at, nowMs) })] })] })] })) }));
}
