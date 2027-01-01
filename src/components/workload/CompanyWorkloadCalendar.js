import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { monthLabel } from "../../lib/fieldCalendarEvents";
import { aggregateJobsByProject, formatManWeeks, formatPlannedHours, monthWeekRange, workloadBand, workloadBandLabel, workloadWeekMap, } from "../../lib/companyManpowerWorkload";
import { CompanyWorkloadBarChart } from "./CompanyWorkloadBarChart";
import { useFieldCompactLayout } from "../../lib/useMediaQuery";
import { FieldMoonIcon, FieldSunIcon } from "../field/FieldViewIcons";
import { readWorkloadDarkMode, writeWorkloadDarkMode } from "../../lib/fieldViewPrefs";
function shiftMonth(viewMonth, delta) {
    return new Date(viewMonth.getFullYear(), viewMonth.getMonth() + delta, 1);
}
export function CompanyWorkloadCalendar({ fetchWeeks, fetchActiveCrew, fetchActiveProjects, loadingMessage = "Loading workload…", mobileView = false, darkMode: darkModeProp, onDarkModeChange, showThemeToggle = true, }) {
    const [viewMonth, setViewMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const [weeks, setWeeks] = useState([]);
    const [activeProjects, setActiveProjects] = useState([]);
    const [crewCapacity, setCrewCapacity] = useState(undefined);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedWeekStart, setSelectedWeekStart] = useState(null);
    const [needsPlanningOpen, setNeedsPlanningOpen] = useState(true);
    const [localDarkMode, setLocalDarkMode] = useState(readWorkloadDarkMode);
    const darkMode = darkModeProp ?? localDarkMode;
    const setDarkMode = useCallback((value) => {
        if (onDarkModeChange) {
            onDarkModeChange(value);
            return;
        }
        setLocalDarkMode(value);
        writeWorkloadDarkMode(value);
    }, [onDarkModeChange]);
    const range = useMemo(() => monthWeekRange(viewMonth), [viewMonth]);
    const weekMap = useMemo(() => workloadWeekMap(weeks), [weeks]);
    const reload = useCallback(async () => {
        setLoading(true);
        setError(null);
        setCrewCapacity(undefined);
        try {
            const [data, crewCount, projects] = await Promise.all([
                fetchWeeks(range.from, range.to),
                fetchActiveCrew().catch(() => 0),
                fetchActiveProjects().catch(() => []),
            ]);
            setWeeks(data);
            setCrewCapacity(crewCount > 0 ? crewCount : null);
            setActiveProjects(projects);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not load workload.");
            setWeeks([]);
            setCrewCapacity(null);
            setActiveProjects([]);
        }
        finally {
            setLoading(false);
        }
    }, [fetchActiveCrew, fetchActiveProjects, fetchWeeks, range.from, range.to]);
    useEffect(() => {
        void reload();
    }, [reload]);
    const monthStats = useMemo(() => {
        let totalHours = 0;
        let lightWeeks = 0;
        let heavyWeeks = 0;
        for (const week of weeks) {
            totalHours += week.totalHours;
            const band = workloadBand(week.totalHours);
            if (band === "light")
                lightWeeks += 1;
            if (band === "heavy")
                heavyWeeks += 1;
        }
        return { totalHours, lightWeeks, heavyWeeks };
    }, [weeks]);
    const selectedWeek = selectedWeekStart ? weekMap.get(selectedWeekStart) ?? null : null;
    const selectedProjects = selectedWeek ? aggregateJobsByProject(selectedWeek.jobs) : [];
    const needsPlanning = activeProjects;
    const compactLayout = useFieldCompactLayout(mobileView);
    if (loading) {
        return _jsx("p", { className: "field-cal-detail-empty", children: loadingMessage });
    }
    return (_jsxs("div", { className: "field-cal field-workload-cal", children: [_jsxs("div", { className: "field-cal-toolbar", children: [_jsxs("div", { className: "field-cal-nav", children: [_jsx("button", { type: "button", className: "field-cal-nav-btn", onClick: () => setViewMonth((m) => shiftMonth(m, -1)), children: "\u2039" }), _jsx("h2", { className: "field-cal-month", children: monthLabel(viewMonth) }), _jsx("button", { type: "button", className: "field-cal-nav-btn", onClick: () => setViewMonth((m) => shiftMonth(m, 1)), children: "\u203A" }), _jsx("button", { type: "button", className: "field-cal-today-btn", onClick: () => {
                                    const now = new Date();
                                    setViewMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                                    setSelectedWeekStart(null);
                                }, children: "Today" })] }), showThemeToggle ? (_jsxs("button", { type: "button", className: "field-cal-today-btn field-workload-theme-btn", onClick: () => setDarkMode(!darkMode), "aria-label": darkMode ? "Switch to light mode" : "Switch to dark mode", title: darkMode ? "Light mode" : "Dark mode", children: [darkMode ? _jsx(FieldSunIcon, {}) : _jsx(FieldMoonIcon, {}), _jsx("span", { children: darkMode ? "Light" : "Dark" })] })) : null] }), _jsxs("p", { className: "field-workload-summary muted small", children: ["Read-only rollup from JobFlow Labor Projections.", " ", monthStats.totalHours > 0
                        ? `${formatPlannedHours(monthStats.totalHours)} planned this month`
                        : "No planned hours this month", monthStats.lightWeeks > 0 ? ` · ${monthStats.lightWeeks} light week${monthStats.lightWeeks === 1 ? "" : "s"}` : "", monthStats.heavyWeeks > 0 ? ` · ${monthStats.heavyWeeks} heavy week${monthStats.heavyWeeks === 1 ? "" : "s"}` : ""] }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: `field-workload-stack${compactLayout ? " field-workload-stack--mobile" : ""}`, children: [_jsx(CompanyWorkloadBarChart, { weeks: weeks, viewMonth: viewMonth, crewCapacity: crewCapacity, selectedWeekStart: selectedWeekStart, onSelectWeek: setSelectedWeekStart, mobileView: compactLayout, darkMode: darkMode }), _jsxs("section", { className: [
                            "field-workload-panel field-workload-panel--focus",
                            needsPlanning.length ? "field-workload-panel--warn" : "",
                            needsPlanningOpen ? "field-workload-panel--open" : "field-workload-panel--collapsed",
                        ]
                            .filter(Boolean)
                            .join(" "), children: [_jsx("button", { type: "button", className: "field-workload-panel-toggle", "aria-expanded": needsPlanningOpen, onClick: () => setNeedsPlanningOpen((open) => !open), children: _jsxs("div", { className: "field-workload-panel-head field-workload-panel-head--toggle", children: [_jsxs("h3", { children: [_jsx("span", { className: "field-workload-panel-chevron", "aria-hidden": true, children: needsPlanningOpen ? "▾" : "▸" }), "Needs planning", needsPlanning.length > 0 ? (_jsx("span", { className: "field-workload-unplanned-count", children: needsPlanning.length })) : null] }), _jsx("p", { className: "field-workload-panel-hint", children: needsPlanning.length
                                                ? "Active projects with no planned hours"
                                                : "All active projects have planned hours" })] }) }), needsPlanningOpen ? (needsPlanning.length ? (_jsx("ul", { className: "field-workload-chip-list", children: needsPlanning.map((project) => (_jsxs("li", { className: "field-workload-chip", children: [_jsxs("span", { className: "field-workload-chip-title", children: ["#", project.jobNumber, " \u00B7 ", project.jobName] }), _jsx("span", { className: "field-workload-chip-meta", children: "0 hrs" })] }, project.projectId || `${project.jobNumber}:${project.jobName}`))) })) : (_jsx("p", { className: "field-cal-detail-empty", children: "All active projects have planned hours." }))) : null] }), _jsxs("section", { className: "field-workload-panel field-workload-panel--week", children: [_jsxs("div", { className: "field-workload-panel-head", children: [_jsx("h3", { children: selectedWeekStart
                                            ? `Week of ${new Date(`${selectedWeekStart}T12:00:00`).toLocaleDateString("en-US", {
                                                month: "long",
                                                day: "numeric",
                                                year: "numeric",
                                            })}`
                                            : "Week detail" }), selectedWeekStart ? (_jsx("button", { type: "button", className: "field-cal-detail-close", onClick: () => setSelectedWeekStart(null), "aria-label": "Clear selected week", children: "\u2715" })) : null] }), selectedWeek ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: `field-workload-band field-workload-band--${workloadBand(selectedWeek.totalHours)}`, children: [_jsx("strong", { children: workloadBandLabel(workloadBand(selectedWeek.totalHours)) }), _jsxs("span", { children: [formatPlannedHours(selectedWeek.totalHours), " \u00B7 ~", formatManWeeks(selectedWeek.totalHours), " people"] })] }), selectedProjects.length ? (_jsx("ul", { className: "field-workload-card-grid", children: selectedProjects.map((project) => (_jsxs("li", { className: "field-cal-detail-item", children: [_jsxs("div", { className: "field-cal-detail-title", children: ["#", project.jobNumber, " \u00B7 ", project.jobName] }), _jsx("div", { className: "field-cal-detail-sub", children: formatPlannedHours(project.totalHours) })] }, project.projectId || project.jobNumber))) })) : (_jsx("p", { className: "field-cal-detail-empty", children: "No planned hours this week." }))] })) : (_jsx("p", { className: "field-cal-detail-empty", children: "Hover or tap a bar to see planned hours for that week across all jobs." }))] })] })] }));
}
