import { gcCompanyName } from "./gcCompanyName";
import { toIsoDateValue } from "./dateInputUtils";
import { normalizeProject } from "../types/database";
import { buildAttentionItems, paintSubmittalStageLabel, parseDashboardStartupItems, resolveDashboardPaintTracker, } from "./projectDashboardSnapshot";
import { daysUntilIso, effectiveDueDateIso } from "./projectStartupItems";
export function computeProjectListSummary(project) {
    const form = normalizeProject(project);
    const tracker = resolveDashboardPaintTracker(form);
    const startupItems = parseDashboardStartupItems(form);
    const attentionCount = buildAttentionItems(form, startupItems).length;
    let nextDueDate = null;
    let nextDueDays = null;
    for (const item of startupItems.items) {
        if (!item.enabled || item.complete)
            continue;
        const due = effectiveDueDateIso(item, form.jobInfo);
        if (!due)
            continue;
        const days = daysUntilIso(due);
        if (days === null)
            continue;
        if (nextDueDays === null || days < nextDueDays) {
            nextDueDays = days;
            nextDueDate = due;
        }
    }
    return {
        submittalStage: paintSubmittalStageLabel(tracker),
        attentionCount,
        openRfiCount: 0,
        nextDueDate,
        nextDueDays,
    };
}
export function computeProjectListSummaries(projects) {
    const map = new Map();
    for (const project of projects) {
        map.set(project.id, computeProjectListSummary(project));
    }
    return map;
}
export const PROJECTS_LIST_SORT_DEFAULT_DIR = {
    start: "desc",
    starting_soon: "asc",
    updated: "desc",
    stale: "desc",
    created: "desc",
    attention: "desc",
    submittal: "asc",
    brushouts: "asc",
    cor: "desc",
    followups: "desc",
    job: "desc",
    name: "asc",
    gc: "asc",
};
const SORT_OPTION_META = {
    start: { label: "Job start", hint: "latest first" },
    starting_soon: { label: "Starting soon", hint: "nearest first" },
    updated: { label: "Last updated", hint: "latest first" },
    stale: { label: "Most stale", hint: "oldest first" },
    created: { label: "Date created", hint: "latest first" },
    attention: { label: "Needs attention", hint: "most first" },
    submittal: { label: "Submittal stage", hint: "pipeline order" },
    brushouts: { label: "Brush-outs", hint: "not added first" },
    cor: { label: "COR", hint: "most pending first" },
    followups: { label: "Follow-ups", hint: "most first" },
    job: { label: "Job #", hint: "highest first" },
    name: { label: "Name", hint: "A–Z" },
    gc: { label: "GC", hint: "A–Z" },
};
const SORT_GROUP_ORDER = [
    { label: "Dates", ids: ["start", "starting_soon", "updated", "stale", "created"] },
    { label: "Status", ids: ["attention", "submittal", "brushouts", "cor", "followups"] },
    { label: "Job", ids: ["job", "name", "gc"] },
];
export const PROJECTS_LIST_SORT_GROUPS = SORT_GROUP_ORDER.map((group) => ({
    label: group.label,
    options: group.ids.map((id) => ({ id, ...SORT_OPTION_META[id] })),
}));
export function projectsListColumnForSort(sort) {
    switch (sort) {
        case "starting_soon":
        case "start":
            return "start";
        case "job":
        case "name":
        case "submittal":
        case "brushouts":
        case "cor":
        case "attention":
        case "followups":
            return sort;
        default:
            return null;
    }
}
export function projectsListSortLabel(sort) {
    return SORT_OPTION_META[sort].label;
}
const SORT_STORAGE_KEY = "jobflow-projects-list-sort";
const FILTER_STORAGE_KEY = "jobflow-projects-list-stage-filter";
const SORT_VALUES = Object.keys(PROJECTS_LIST_SORT_DEFAULT_DIR);
/** Default direction when first selecting a sort mode. */
export function defaultSortDir(sort) {
    return PROJECTS_LIST_SORT_DEFAULT_DIR[sort];
}
function projectJobStartMs(project) {
    const iso = toIsoDateValue(normalizeProject(project).jobInfo.start_date.trim());
    if (!iso)
        return null;
    const time = new Date(`${iso}T12:00:00`).getTime();
    return Number.isNaN(time) ? null : time;
}
const FILTER_VALUES = [
    "all",
    "not_started",
    "not_needed",
    "match_existing",
    "ordered",
    "submitted",
    "revision",
    "approved",
];
const DEFAULT_SORT_STATE = { sort: "start", dir: "desc" };
export function loadProjectsListSortState() {
    try {
        const stored = localStorage.getItem(SORT_STORAGE_KEY);
        if (!stored)
            return DEFAULT_SORT_STATE;
        if (SORT_VALUES.includes(stored)) {
            const sort = stored;
            return { sort, dir: defaultSortDir(sort) };
        }
        const parsed = JSON.parse(stored);
        if (parsed.sort && SORT_VALUES.includes(parsed.sort)) {
            const sort = parsed.sort;
            const dir = parsed.dir === "asc" || parsed.dir === "desc" ? parsed.dir : defaultSortDir(sort);
            return { sort, dir };
        }
    }
    catch {
        /* ignore */
    }
    return DEFAULT_SORT_STATE;
}
/** @deprecated Prefer loadProjectsListSortState */
export function loadProjectsListSort() {
    return loadProjectsListSortState().sort;
}
export function saveProjectsListSortState(state) {
    try {
        localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(state));
    }
    catch {
        /* ignore */
    }
}
/** @deprecated Prefer saveProjectsListSortState */
export function saveProjectsListSort(sort) {
    saveProjectsListSortState({ sort, dir: defaultSortDir(sort) });
}
export function nextProjectsListSortState(current, nextSort) {
    if (current.sort === nextSort) {
        return { sort: nextSort, dir: current.dir === "asc" ? "desc" : "asc" };
    }
    return { sort: nextSort, dir: defaultSortDir(nextSort) };
}
export function loadProjectsListStageFilter() {
    try {
        const stored = sessionStorage.getItem(FILTER_STORAGE_KEY);
        if (stored && FILTER_VALUES.includes(stored)) {
            return stored;
        }
    }
    catch {
        /* ignore */
    }
    return "all";
}
export function saveProjectsListStageFilter(filter) {
    try {
        sessionStorage.setItem(FILTER_STORAGE_KEY, filter);
    }
    catch {
        /* ignore */
    }
}
function stageMatchesFilter(stage, filter) {
    if (filter === "all")
        return true;
    const map = {
        not_started: "Not started",
        not_needed: "Not Needed",
        match_existing: "Match Existing",
        ordered: "Ordered",
        submitted: "Submitted",
        revision: "Revision",
        approved: "Approved",
    };
    return stage === map[filter];
}
export function filterProjectsByStage(projects, summaries, filter) {
    if (filter === "all")
        return projects;
    return projects.filter((p) => stageMatchesFilter(summaries.get(p.id)?.submittalStage ?? "", filter));
}
const SUBMITTAL_STAGE_ORDER = [
    "Not started",
    "Ordered",
    "Submitted",
    "Revision",
    "Approved",
    "Match Existing",
    "Not Needed",
];
function compareJobNumber(a, b) {
    const na = parseInt(a.replace(/\D/g, ""), 10);
    const nb = parseInt(b.replace(/\D/g, ""), 10);
    if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb)
        return na - nb;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}
function compareName(a, b) {
    return (a.job_name ?? "").localeCompare(b.job_name ?? "", undefined, { sensitivity: "base" });
}
function applyDir(cmp, dir) {
    return dir === "asc" ? cmp : -cmp;
}
/** Direction applies to the primary key. Equal keys fall back to Name A–Z. */
function finishSort(cmp, dir, a, b) {
    if (cmp !== 0)
        return applyDir(cmp, dir);
    return compareName(a, b);
}
function timestampOrNull(value) {
    if (!value)
        return null;
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? null : time;
}
/** Missing updates count as the oldest timestamp, matching the spotlight tie-break. */
function attentionUpdatedMs(project) {
    return timestampOrNull(project.updated_at) ?? 0;
}
function compareMissingLast(aValue, bValue, dir, a, b, compareValues) {
    if (aValue === null && bValue === null)
        return compareName(a, b);
    if (aValue === null)
        return 1;
    if (bValue === null)
        return -1;
    return finishSort(compareValues(aValue, bValue), dir, a, b);
}
function startIso(project) {
    const iso = toIsoDateValue(normalizeProject(project).jobInfo.start_date.trim());
    return iso || null;
}
export function projectStartDaysUntil(project) {
    const iso = startIso(project);
    if (!iso)
        return null;
    return daysUntilIso(iso);
}
/**
 * Ascending rank for Starting soon: today and future dates by days-until,
 * then jobs that have already started (most recently started first).
 */
function startingSoonRank(iso) {
    const days = daysUntilIso(iso);
    if (days === null)
        return Number.MAX_SAFE_INTEGER;
    if (days >= 0)
        return days;
    return 100_000 + -days;
}
function submittalRank(stage) {
    const index = SUBMITTAL_STAGE_ORDER.indexOf(stage);
    return index === -1 ? SUBMITTAL_STAGE_ORDER.length : index;
}
export function compareProjectsForListSort(a, b, summaries, sort, dir = defaultSortDir(sort), brushoutsAdded, corCounts, followUpCounts) {
    if (sort === "start") {
        return compareMissingLast(projectJobStartMs(a), projectJobStartMs(b), dir, a, b, (left, right) => left - right);
    }
    if (sort === "starting_soon") {
        const isoA = startIso(a);
        const isoB = startIso(b);
        const rankA = isoA ? startingSoonRank(isoA) : null;
        const rankB = isoB ? startingSoonRank(isoB) : null;
        return compareMissingLast(rankA, rankB, dir, a, b, (left, right) => left - right);
    }
    if (sort === "updated" || sort === "created") {
        const read = sort === "updated" ? timestampOrNull(a.updated_at) : timestampOrNull(a.created_at);
        const other = sort === "updated" ? timestampOrNull(b.updated_at) : timestampOrNull(b.created_at);
        return compareMissingLast(read, other, dir, a, b, (left, right) => left - right);
    }
    if (sort === "stale") {
        return compareMissingLast(timestampOrNull(a.updated_at), timestampOrNull(b.updated_at), dir, a, b, (left, right) => right - left);
    }
    if (sort === "job") {
        return finishSort(compareJobNumber(a.job_number ?? "", b.job_number ?? ""), dir, a, b);
    }
    if (sort === "name") {
        return finishSort(compareName(a, b), dir, a, b);
    }
    if (sort === "gc") {
        const ga = gcCompanyName(a.contractor ?? "");
        const gb = gcCompanyName(b.contractor ?? "");
        if (!ga && !gb)
            return compareName(a, b);
        if (!ga)
            return 1;
        if (!gb)
            return -1;
        return finishSort(ga.localeCompare(gb, undefined, { sensitivity: "base" }), dir, a, b);
    }
    if (sort === "submittal") {
        const ra = submittalRank(summaries.get(a.id)?.submittalStage ?? "");
        const rb = submittalRank(summaries.get(b.id)?.submittalStage ?? "");
        return finishSort(ra - rb, dir, a, b);
    }
    if (sort === "brushouts") {
        const ba = brushoutsAdded?.has(a.id) ? 1 : 0;
        const bb = brushoutsAdded?.has(b.id) ? 1 : 0;
        return finishSort(ba - bb, dir, a, b);
    }
    if (sort === "cor") {
        return finishSort((corCounts?.get(a.id) ?? 0) - (corCounts?.get(b.id) ?? 0), dir, a, b);
    }
    if (sort === "followups") {
        return finishSort((followUpCounts?.get(a.id) ?? 0) - (followUpCounts?.get(b.id) ?? 0), dir, a, b);
    }
    const flagsA = summaries.get(a.id)?.attentionCount ?? 0;
    const flagsB = summaries.get(b.id)?.attentionCount ?? 0;
    if (flagsA !== flagsB)
        return finishSort(flagsA - flagsB, dir, a, b);
    const stale = attentionUpdatedMs(a) - attentionUpdatedMs(b);
    if (stale !== 0)
        return stale;
    return compareName(a, b);
}
/**
 * Pick the projects-list spotlight banner model.
 * Flagged jobs: highest flag count, then stalest `updated_at`.
 * No flags: all-clear state.
 */
export function getSpotlight(projects, summaries) {
    const flagged = projects
        .map((project) => {
        const summary = summaries.get(project.id);
        const flagCount = summary?.attentionCount ?? 0;
        return summary && flagCount > 0 ? { project, summary, flagCount } : null;
    })
        .filter((row) => row != null);
    if (!flagged.length) {
        return { kind: "clear", projectCount: projects.length };
    }
    flagged.sort((a, b) => {
        if (b.flagCount !== a.flagCount)
            return b.flagCount - a.flagCount;
        return attentionUpdatedMs(a.project) - attentionUpdatedMs(b.project);
    });
    const top = flagged[0];
    const totalFlags = flagged.reduce((sum, row) => sum + row.flagCount, 0);
    const updated = top.project.updated_at ? new Date(top.project.updated_at).getTime() : Date.now();
    const daysStale = Math.max(0, Math.floor((Date.now() - updated) / 86_400_000));
    return {
        kind: "attention",
        project: top.project,
        summary: top.summary,
        totalFlags,
        jobCount: flagged.length,
        daysStale,
    };
}
/** @deprecated Prefer getSpotlight */
export function computeProjectsAttentionSpotlight(projects, summaries) {
    const spot = getSpotlight(projects, summaries);
    return spot.kind === "attention" ? spot : null;
}
export function formatProjectUpdatedShort(value) {
    if (!value)
        return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime()))
        return "—";
    return d.toLocaleDateString(undefined, { month: "numeric", day: "numeric" });
}
export function isDueSoonOrOverdue(summary) {
    return summary.nextDueDays !== null && summary.nextDueDays <= 7;
}
export function statusBadgeDueLabel(summary) {
    if (summary.nextDueDays === null)
        return null;
    if (summary.nextDueDays < 0)
        return "Overdue";
    if (summary.nextDueDays === 0)
        return "Due today";
    return `Due ${summary.nextDueDays}d`;
}
