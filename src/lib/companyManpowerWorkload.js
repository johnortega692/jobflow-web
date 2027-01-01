import { dateToKey, keyToDate } from "./fieldCalendarEvents";
import { HOURS_PER_MAN_WEEK, mondayOnOrBefore } from "./manpowerCalendar";
import { supabase } from "./supabase";
import { fieldViewRpcAuthArgs, loadFieldViewSession, noteFieldViewSessionFailure, } from "./fieldViewAuth";
/** Planned hours below this = light / slow week (~2 people). */
export const WORKLOAD_LIGHT_MAX_HOURS = 80;
/** Planned hours above this = heavy week (~8+ people). */
export const WORKLOAD_HEAVY_MIN_HOURS = 320;
/** Default crew capacity line on the workload bar chart. */
export const WORKLOAD_CAPACITY_PEOPLE = 10;
export function workloadBand(totalHours) {
    if (totalHours <= 0)
        return "empty";
    if (totalHours < WORKLOAD_LIGHT_MAX_HOURS)
        return "light";
    if (totalHours > WORKLOAD_HEAVY_MIN_HOURS)
        return "heavy";
    return "normal";
}
export function workloadBandLabel(band) {
    switch (band) {
        case "light":
            return "Light";
        case "heavy":
            return "Heavy";
        case "normal":
            return "Normal";
        default:
            return "No plan";
    }
}
export function formatPlannedHours(hours) {
    if (hours <= 0)
        return "0 hrs";
    return `${Math.round(hours)} hrs`;
}
export function formatManWeeks(hours) {
    if (hours <= 0)
        return "0";
    const mw = hours / HOURS_PER_MAN_WEEK;
    return Number.isInteger(mw) ? String(mw) : mw.toFixed(1);
}
export function hoursToPeople(hours) {
    return hours / HOURS_PER_MAN_WEEK;
}
export function formatPeople(hours) {
    if (hours <= 0)
        return "0";
    const people = hoursToPeople(hours);
    return Number.isInteger(people) ? String(people) : people.toFixed(1);
}
const WORKLOAD_CHART_COLORS = [
    "#2563eb",
    "#16a34a",
    "#ca8a04",
    "#9333ea",
    "#db2777",
    "#ea580c",
    "#0891b2",
    "#65a30d",
    "#7c3aed",
    "#be123c",
    "#0d9488",
    "#a16207",
    "#4f46e5",
    "#64748b",
];
function projectChartKey(projectId, jobNumber, jobName) {
    return projectId || `${jobNumber}:${jobName}`;
}
function projectChartLabel(jobNumber, jobName) {
    return jobNumber ? `#${jobNumber} ${jobName}` : jobName;
}
export function chartVisibleSundayWeekStarts(viewMonth) {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const monthStart = new Date(year, month, 1);
    const rangeStart = new Date(monthStart);
    rangeStart.setDate(monthStart.getDate() - monthStart.getDay() - 7);
    const monthEnd = new Date(year, month + 1, 0);
    const rangeEnd = new Date(monthEnd);
    rangeEnd.setDate(monthEnd.getDate() - monthEnd.getDay() + 7);
    const weeks = [];
    const cursor = new Date(rangeStart);
    while (cursor <= rangeEnd) {
        weeks.push(dateToKey(cursor));
        cursor.setDate(cursor.getDate() + 7);
    }
    return weeks;
}
/** Map a Sunday-start display week to the Monday rollup key used in workload data. */
export function sundayWeekToRollupKey(sundayIso) {
    const sunday = keyToDate(sundayIso);
    if (!sunday)
        return sundayIso;
    const monday = new Date(sunday);
    monday.setDate(sunday.getDate() + 1);
    return dateToKey(monday);
}
export function buildWorkloadChartModel(weeks, options) {
    const capacityPeople = options?.capacityPeople;
    const visibleSundayWeeks = options?.visibleSundayWeeks;
    const totals = new Map();
    for (const week of weeks) {
        for (const job of week.jobs) {
            const key = projectChartKey(job.projectId, job.jobNumber, job.jobName);
            const label = projectChartLabel(job.jobNumber, job.jobName);
            const existing = totals.get(key) ?? { label, hours: 0 };
            existing.hours += job.hours;
            totals.set(key, existing);
        }
    }
    const ranked = [...totals.entries()].sort((a, b) => b[1].hours - a[1].hours);
    const jobs = ranked.map(([key, meta], index) => ({
        key,
        label: meta.label,
        color: WORKLOAD_CHART_COLORS[index % WORKLOAD_CHART_COLORS.length],
    }));
    const weekByRollupKey = new Map(weeks.map((week) => [week.weekStart, week]));
    const sourceWeeks = visibleSundayWeeks?.map((sundayStart) => {
        const rollupKey = sundayWeekToRollupKey(sundayStart);
        return {
            rollupKey,
            labelWeekStart: sundayStart,
            week: weekByRollupKey.get(rollupKey) ?? {
                weekStart: rollupKey,
                totalHours: 0,
                jobs: [],
            },
        };
    }) ??
        weeks.map((week) => ({
            rollupKey: week.weekStart,
            labelWeekStart: week.weekStart,
            week,
        }));
    const chartWeeks = sourceWeeks.map(({ rollupKey, labelWeekStart, week }) => {
        const byKey = new Map();
        for (const job of week.jobs) {
            const key = projectChartKey(job.projectId, job.jobNumber, job.jobName);
            const label = projectChartLabel(job.jobNumber, job.jobName);
            const existing = byKey.get(key) ?? { key, label, hours: 0, people: 0 };
            existing.hours += job.hours;
            existing.people = hoursToPeople(existing.hours);
            byKey.set(key, existing);
        }
        const segments = jobs
            .map((job) => byKey.get(job.key))
            .filter((segment) => Boolean(segment && segment.hours > 0));
        const totalHours = week.totalHours;
        return {
            weekStart: rollupKey,
            labelWeekStart,
            totalHours,
            totalPeople: hoursToPeople(totalHours),
            segments,
        };
    });
    const peakPeople = chartWeeks.reduce((max, week) => Math.max(max, week.totalPeople), 0);
    const yMax = capacityPeople != null && capacityPeople > 0
        ? Math.max(capacityPeople, Math.ceil(peakPeople), 1)
        : Math.max(Math.ceil(peakPeople), 1);
    return { weeks: chartWeeks, jobs, capacityPeople: capacityPeople ?? null, yMax };
}
export function formatWorkloadWeekLabel(weekStart) {
    return new Date(`${weekStart}T12:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
    });
}
export function weekStartKeyForDate(date) {
    return dateToKey(mondayOnOrBefore(date));
}
function normalizeWeek(raw) {
    return {
        weekStart: raw.week_start,
        totalHours: Number(raw.total_hours) || 0,
        jobs: (raw.jobs ?? []).map((j) => ({
            projectId: j.project_id,
            jobNumber: j.job_number,
            jobName: j.job_name,
            phaseId: j.phase_id,
            phaseName: j.phase_name,
            hours: Number(j.hours) || 0,
        })),
    };
}
function parseWorkloadResponse(data) {
    if (!Array.isArray(data))
        return [];
    return data.map((row) => normalizeWeek(row));
}
export function workloadWeekMap(weeks) {
    return new Map(weeks.map((w) => [w.weekStart, w]));
}
export function monthWeekRange(viewMonth) {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const gridStart = new Date(year, month, 1);
    gridStart.setDate(gridStart.getDate() - gridStart.getDay());
    const gridEnd = new Date(gridStart);
    gridEnd.setDate(gridStart.getDate() + 41);
    return {
        from: dateToKey(mondayOnOrBefore(gridStart)),
        to: dateToKey(mondayOnOrBefore(gridEnd)),
    };
}
export async function fetchCompanyManpowerWorkload(fromWeek, toWeek) {
    const { data, error } = await supabase.rpc("get_company_manpower_workload", {
        p_from_week: fromWeek,
        p_to_week: toWeek,
    });
    if (error)
        throw new Error(error.message);
    return parseWorkloadResponse(data);
}
export async function fetchFieldViewCompanyManpowerWorkload(fromWeek, toWeek) {
    const session = loadFieldViewSession();
    const auth = fieldViewRpcAuthArgs(session);
    if (!auth.p_caller_id || !auth.p_session_token) {
        throw new Error("Sign in to Field View to load the workload calendar.");
    }
    const { data, error } = await supabase.rpc("field_view_company_manpower_workload", {
        ...auth,
        p_from_week: fromWeek,
        p_to_week: toWeek,
    });
    if (error) {
        noteFieldViewSessionFailure(error.message);
        throw new Error(error.message);
    }
    return parseWorkloadResponse(data);
}
/** Active roster headcount — same filter as Manpower Cal get_state employees (active only). */
export async function fetchCompanyManpowerActiveCrew() {
    const { data, error } = await supabase.rpc("get_company_manpower_active_crew");
    if (error)
        throw new Error(error.message);
    return Number(data) || 0;
}
export async function fetchFieldViewManpowerActiveCrew() {
    const session = loadFieldViewSession();
    const auth = fieldViewRpcAuthArgs(session);
    if (!auth.p_caller_id || !auth.p_session_token) {
        throw new Error("Sign in to Field View to load crew capacity.");
    }
    const { data, error } = await supabase.rpc("field_view_company_manpower_active_crew", auth);
    if (error) {
        noteFieldViewSessionFailure(error.message);
        throw new Error(error.message);
    }
    return Number(data) || 0;
}
function parseActiveProjectsResponse(data) {
    const rows = Array.isArray(data) ? data : [];
    return rows
        .map((raw) => {
        const row = raw;
        return {
            projectId: String(row.project_id ?? ""),
            jobNumber: String(row.job_number ?? ""),
            jobName: String(row.job_name ?? ""),
        };
    })
        .filter((p) => p.projectId || p.jobNumber || p.jobName);
}
export async function fetchCompanyManpowerActiveProjects() {
    const { data, error } = await supabase.rpc("get_company_manpower_active_projects");
    if (error)
        throw new Error(error.message);
    return parseActiveProjectsResponse(data);
}
export async function fetchFieldViewCompanyManpowerActiveProjects() {
    const session = loadFieldViewSession();
    const auth = fieldViewRpcAuthArgs(session);
    if (!auth.p_caller_id || !auth.p_session_token) {
        throw new Error("Sign in to Field View to load active projects.");
    }
    const { data, error } = await supabase.rpc("field_view_company_manpower_active_projects", auth);
    if (error) {
        noteFieldViewSessionFailure(error.message);
        throw new Error(error.message);
    }
    return parseActiveProjectsResponse(data);
}
export function aggregateJobsByProject(jobs) {
    const byProject = new Map();
    for (const job of jobs) {
        const key = job.projectId || `${job.jobNumber}:${job.jobName}`;
        const existing = byProject.get(key) ?? {
            projectId: job.projectId,
            jobNumber: job.jobNumber,
            jobName: job.jobName,
            totalHours: 0,
            phases: [],
        };
        existing.totalHours += job.hours;
        existing.phases.push({ phaseName: job.phaseName, hours: job.hours });
        byProject.set(key, existing);
    }
    return [...byProject.values()].sort((a, b) => a.jobNumber.localeCompare(b.jobNumber));
}
