import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { buildFieldCalendarEvents, buildMonthGrid, groupEventsByDate, monthLabel, } from "../../lib/fieldCalendarEvents";
import { FieldLoadingPanel, useFieldDashboard } from "./FieldDashboardLayout";
import { useFieldCompactLayout } from "../../lib/useMediaQuery";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_VISIBLE_EVENTS = 3;
function shiftMonth(viewMonth, delta) {
    return new Date(viewMonth.getFullYear(), viewMonth.getMonth() + delta, 1);
}
function EventChip({ event }) {
    return (_jsxs("div", { className: `field-cal-event field-cal-event--${event.kind}`, title: `${event.jobNumber} · ${event.jobName}`, children: [_jsx("span", { className: "field-cal-event-job", children: event.jobNumber }), _jsx("span", { className: "field-cal-event-detail", children: event.detail })] }));
}
export function FieldCalendarDashboardPage() {
    const { paintRows, wcRows, loading, mobileView } = useFieldDashboard();
    const compactLayout = useFieldCompactLayout(mobileView);
    const [viewMonth, setViewMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const [selectedKey, setSelectedKey] = useState(null);
    const events = useMemo(() => buildFieldCalendarEvents(paintRows, wcRows), [paintRows, wcRows]);
    const byDate = useMemo(() => groupEventsByDate(events), [events]);
    const cells = useMemo(() => buildMonthGrid(viewMonth), [viewMonth]);
    const selectedEvents = selectedKey ? (byDate.get(selectedKey) ?? []) : [];
    const startCount = events.filter((e) => e.kind === "start").length;
    const installCount = events.filter((e) => e.kind === "install").length;
    if (loading)
        return _jsx(FieldLoadingPanel, { message: "Loading calendar\u2026" });
    return (_jsxs("div", { className: "field-cal", children: [_jsxs("div", { className: "field-cal-toolbar", children: [_jsxs("div", { className: "field-cal-nav", children: [_jsx("button", { type: "button", className: "field-cal-nav-btn", onClick: () => setViewMonth((m) => shiftMonth(m, -1)), children: "\u2039" }), _jsx("h2", { className: "field-cal-month", children: monthLabel(viewMonth) }), _jsx("button", { type: "button", className: "field-cal-nav-btn", onClick: () => setViewMonth((m) => shiftMonth(m, 1)), children: "\u203A" }), _jsx("button", { type: "button", className: "field-cal-today-btn", onClick: () => {
                                    const now = new Date();
                                    setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                                    setSelectedKey(null);
                                }, children: "Today" })] }), _jsxs("div", { className: "field-cal-legend", children: [_jsxs("span", { className: "field-cal-legend-item", children: [_jsx("span", { className: "field-cal-legend-dot field-cal-legend-dot--start" }), "Job start (", startCount, ")"] }), _jsxs("span", { className: "field-cal-legend-item", children: [_jsx("span", { className: "field-cal-legend-dot field-cal-legend-dot--install" }), "WC install (", installCount, ")"] })] })] }), _jsxs("div", { className: `field-cal-body${compactLayout ? " field-cal-body--mobile" : ""}`, children: [_jsxs("div", { className: "field-cal-grid-wrap", children: [_jsx("div", { className: "field-cal-weekdays", children: WEEKDAYS.map((day) => (_jsx("div", { className: "field-cal-weekday", children: day }, day))) }), _jsx("div", { className: "field-cal-grid", children: cells.map((cell) => {
                                    const dayEvents = byDate.get(cell.dateKey) ?? [];
                                    const visible = dayEvents.slice(0, MAX_VISIBLE_EVENTS);
                                    const overflow = dayEvents.length - visible.length;
                                    const isSelected = selectedKey === cell.dateKey;
                                    return (_jsxs("button", { type: "button", className: `field-cal-day${cell.inMonth ? "" : " field-cal-day--muted"}${cell.isToday ? " field-cal-day--today" : ""}${isSelected ? " field-cal-day--selected" : ""}${dayEvents.length ? " field-cal-day--has-events" : ""}`, onClick: () => setSelectedKey(cell.dateKey), children: [_jsx("span", { className: "field-cal-day-num", children: cell.date.getDate() }), _jsxs("div", { className: "field-cal-day-events", children: [visible.map((event) => (_jsx(EventChip, { event: event }, event.id))), overflow > 0 && _jsxs("div", { className: "field-cal-overflow", children: ["+", overflow, " more"] })] })] }, cell.dateKey));
                                }) })] }), _jsxs("aside", { className: `field-cal-detail${selectedKey ? " field-cal-detail--open" : ""}`, children: [_jsxs("div", { className: "field-cal-detail-head", children: [_jsx("h3", { children: selectedKey
                                            ? new Date(`${selectedKey}T12:00:00`).toLocaleDateString("en-US", {
                                                weekday: "long",
                                                month: "long",
                                                day: "numeric",
                                                year: "numeric",
                                            })
                                            : "Select a day" }), selectedKey && (_jsx("button", { type: "button", className: "field-cal-detail-close", onClick: () => setSelectedKey(null), children: "\u2715" }))] }), selectedKey ? (selectedEvents.length ? (_jsx("ul", { className: "field-cal-detail-list", children: selectedEvents.map((event) => (_jsxs("li", { className: `field-cal-detail-item field-cal-detail-item--${event.kind}`, children: [_jsx("div", { className: "field-cal-detail-kind", children: event.kind === "start" ? "Job start" : "WC install" }), _jsxs("div", { className: "field-cal-detail-title", children: ["#", event.jobNumber, " \u00B7 ", event.jobName] }), _jsx("div", { className: "field-cal-detail-sub", children: event.detail })] }, event.id))) })) : (_jsx("p", { className: "field-cal-detail-empty", children: "No scheduled jobs on this day." }))) : (_jsx("p", { className: "field-cal-detail-empty", children: "Tap a day to see job start and wallcovering install dates." }))] })] })] }));
}
