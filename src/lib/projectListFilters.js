import { projectStartDaysUntil } from "./projectListSummary";
import { gcCompanyName } from "./gcCompanyName";
import { isRainRiskChip, isRainWatchChip, projectWeatherChip, } from "./projectWeatherDisplay";
import { isRainRelevant } from "./exteriorWorkWindow";
/** Pipeline order. Ordered, Submitted, and Revision share the active-pill gold. */
export const PROJECT_STATUS_CHIPS = [
    { id: "not_started", label: "Not started", stage: "Not started", dot: "not-started" },
    { id: "ordered", label: "Ordered", stage: "Ordered", dot: "active" },
    { id: "submitted", label: "Submitted", stage: "Submitted", dot: "active" },
    { id: "revision", label: "Revision", stage: "Revision", dot: "active" },
    { id: "approved", label: "Approved", stage: "Approved", dot: "approved" },
    { id: "match_existing", label: "Match Existing", stage: "Match Existing", dot: "match" },
    { id: "not_needed", label: "Not Needed", stage: "Not Needed", dot: "not-needed" },
];
const STATUS_IDS = new Set(PROJECT_STATUS_CHIPS.map((chip) => chip.id));
const FILTERS_STORAGE_KEY = "jobflow-projects-list-filters";
const LEGACY_STAGE_KEY = "jobflow-projects-list-stage-filter";
export function defaultProjectsListFilters() {
    return {
        stages: [],
        gcs: [],
        brushouts: "any",
        start: "any",
        flaggedOnly: false,
        includeClosed: false,
        exteriorOnly: false,
        rainRisk: false,
        rainWatchOnly: false,
    };
}
function stageIdForLabel(stage) {
    return PROJECT_STATUS_CHIPS.find((chip) => chip.stage === stage)?.id ?? null;
}
export function projectsListPanelFilterCount(filters) {
    let count = filters.gcs.length;
    if (filters.brushouts !== "any")
        count += 1;
    if (filters.start !== "any")
        count += 1;
    if (filters.flaggedOnly)
        count += 1;
    if (filters.includeClosed)
        count += 1;
    return count;
}
export function projectsListDesktopFilterCount(filters) {
    let count = projectsListPanelFilterCount(filters) + filters.stages.length;
    if (filters.exteriorOnly)
        count += 1;
    if (filters.rainRisk)
        count += 1;
    if (filters.rainWatchOnly)
        count += 1;
    return count;
}
const START_PILL_LABEL = {
    started: "Already started",
    next_30: "Next 30 days",
    next_90: "Next 90 days",
    beyond_90: "90+ days out",
};
export function projectsListActiveFilterPills(filters) {
    const pills = [];
    for (const chip of PROJECT_STATUS_CHIPS) {
        if (filters.stages.includes(chip.id)) {
            pills.push({ key: `stage:${chip.id}`, label: `Status: ${chip.label}` });
        }
    }
    for (const gc of [...filters.gcs].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))) {
        pills.push({ key: `gc:${gc}`, label: `GC: ${gc}` });
    }
    if (filters.brushouts === "added")
        pills.push({ key: "brushouts", label: "Brush-outs: Added" });
    if (filters.brushouts === "not_added")
        pills.push({ key: "brushouts", label: "Brush-outs: Not added" });
    if (filters.start !== "any") {
        pills.push({ key: "start", label: `Start: ${START_PILL_LABEL[filters.start]}` });
    }
    if (filters.flaggedOnly)
        pills.push({ key: "flagged", label: "Flagged only" });
    if (filters.includeClosed)
        pills.push({ key: "closed", label: "Including closed" });
    if (filters.exteriorOnly)
        pills.push({ key: "exterior", label: "Exterior only" });
    if (filters.rainRisk)
        pills.push({ key: "rain", label: "Rain risk" });
    if (filters.rainWatchOnly)
        pills.push({ key: "rainWatch", label: "Rain watch" });
    return pills;
}
export function removeProjectsListFilterPill(filters, key) {
    if (key.startsWith("stage:")) {
        const id = key.slice("stage:".length);
        return { ...filters, stages: filters.stages.filter((stage) => stage !== id) };
    }
    if (key.startsWith("gc:")) {
        const name = key.slice("gc:".length);
        return { ...filters, gcs: filters.gcs.filter((gc) => gc !== name) };
    }
    if (key === "brushouts")
        return { ...filters, brushouts: "any" };
    if (key === "start")
        return { ...filters, start: "any" };
    if (key === "flagged")
        return { ...filters, flaggedOnly: false };
    if (key === "closed")
        return { ...filters, includeClosed: false };
    if (key === "exterior")
        return { ...filters, exteriorOnly: false };
    if (key === "rain")
        return { ...filters, rainRisk: false };
    if (key === "rainWatch")
        return { ...filters, rainWatchOnly: false };
    return filters;
}
export function resetProjectsListPanelFilters(filters) {
    return {
        ...filters,
        gcs: [],
        brushouts: "any",
        start: "any",
        flaggedOnly: false,
        includeClosed: false,
    };
}
export function resetProjectsListDesktopFilters(filters) {
    return {
        ...resetProjectsListPanelFilters(filters),
        stages: [],
        exteriorOnly: false,
        rainRisk: false,
    };
}
function parseFilters(raw) {
    const parsed = JSON.parse(raw);
    const base = defaultProjectsListFilters();
    const stages = Array.isArray(parsed.stages)
        ? parsed.stages.filter((id) => typeof id === "string" && STATUS_IDS.has(id))
        : [];
    const gcs = Array.isArray(parsed.gcs)
        ? [...new Set(parsed.gcs.filter((name) => typeof name === "string" && name.trim().length > 0).map((name) => name.trim()))]
        : [];
    const brushouts = parsed.brushouts === "added" || parsed.brushouts === "not_added" || parsed.brushouts === "any"
        ? parsed.brushouts
        : "any";
    const start = parsed.start === "started" ||
        parsed.start === "next_30" ||
        parsed.start === "next_90" ||
        parsed.start === "beyond_90" ||
        parsed.start === "any"
        ? parsed.start
        : "any";
    return {
        ...base,
        stages,
        gcs,
        brushouts,
        start,
        flaggedOnly: Boolean(parsed.flaggedOnly),
        includeClosed: Boolean(parsed.includeClosed),
        exteriorOnly: Boolean(parsed.exteriorOnly),
        rainRisk: Boolean(parsed.rainRisk),
        rainWatchOnly: Boolean(parsed.rainWatchOnly),
    };
}
function legacyStages() {
    try {
        const stored = sessionStorage.getItem(LEGACY_STAGE_KEY);
        if (stored && STATUS_IDS.has(stored))
            return [stored];
    }
    catch {
        /* ignore */
    }
    return [];
}
export function loadProjectsListFilters() {
    try {
        const stored = localStorage.getItem(FILTERS_STORAGE_KEY);
        if (stored) {
            const parsed = parseFilters(stored);
            if (parsed)
                return parsed;
        }
    }
    catch {
        /* ignore */
    }
    const stages = legacyStages();
    return stages.length ? { ...defaultProjectsListFilters(), stages } : defaultProjectsListFilters();
}
export function saveProjectsListFilters(filters) {
    try {
        localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(filters));
    }
    catch {
        /* ignore */
    }
}
function matchesSearch(project, search) {
    const q = search.trim().toLowerCase();
    if (!q)
        return true;
    return [project.job_number, project.job_name, project.contractor, project.architect, project.owner, project.job_address, project.job_address2]
        .join(" ")
        .toLowerCase()
        .includes(q);
}
function matchesStart(project, start) {
    if (start === "any")
        return true;
    const days = projectStartDaysUntil(project);
    if (days === null)
        return false;
    if (start === "started")
        return days < 0;
    if (start === "next_30")
        return days >= 0 && days <= 30;
    if (start === "next_90")
        return days >= 0 && days <= 90;
    return days > 90;
}
function countsForRainWatch(project, nowMs) {
    const today = new Date(nowMs);
    const tomorrow = new Date(nowMs);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return isRainRelevant(project, today) || isRainRelevant(project, tomorrow);
}
export function projectMatchesListFilters(project, filters, ctx, options) {
    if (!filters.includeClosed && ctx.doneIds.has(project.id))
        return false;
    if (!matchesSearch(project, ctx.search))
        return false;
    if (filters.gcs.length) {
        const name = gcCompanyName(project.contractor ?? "");
        if (!filters.gcs.some((gc) => gcCompanyName(gc) === name))
            return false;
    }
    if (filters.brushouts === "added" && !ctx.brushoutsAdded.has(project.id))
        return false;
    if (filters.brushouts === "not_added" && ctx.brushoutsAdded.has(project.id))
        return false;
    if (!matchesStart(project, filters.start))
        return false;
    if (filters.flaggedOnly && (ctx.summaries.get(project.id)?.attentionCount ?? 0) <= 0)
        return false;
    if (filters.exteriorOnly && project.is_exterior !== true)
        return false;
    if (filters.rainRisk || filters.rainWatchOnly) {
        const chip = projectWeatherChip(project, ctx.weatherByProject.get(project.id), ctx.nowMs);
        if (filters.rainRisk && !isRainRiskChip(chip))
            return false;
        if (filters.rainWatchOnly && ctx.rainWatchIds) {
            if (!ctx.rainWatchIds.has(project.id))
                return false;
        }
        else if (filters.rainWatchOnly) {
            if (!isRainWatchChip(chip))
                return false;
            if (!countsForRainWatch(project, ctx.nowMs))
                return false;
        }
    }
    if (!options?.ignoreStatus && filters.stages.length) {
        const stage = ctx.summaries.get(project.id)?.submittalStage ?? "";
        const id = stageIdForLabel(stage);
        if (!id || !filters.stages.includes(id))
            return false;
    }
    return true;
}
export function filterProjectsForList(projects, filters, ctx, options) {
    return projects.filter((project) => projectMatchesListFilters(project, filters, ctx, options));
}
export function statusChipCounts(projects, summaries) {
    const counts = Object.fromEntries(PROJECT_STATUS_CHIPS.map((chip) => [chip.id, 0]));
    for (const project of projects) {
        const id = stageIdForLabel(summaries.get(project.id)?.submittalStage ?? "");
        if (id)
            counts[id] += 1;
    }
    return counts;
}
export function generalContractorOptions(projects) {
    const counts = new Map();
    for (const project of projects) {
        const name = gcCompanyName(project.contractor ?? "");
        if (!name)
            continue;
        counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}
export function toggleStatusFilter(filters, id) {
    const stages = filters.stages.includes(id)
        ? filters.stages.filter((stage) => stage !== id)
        : [...filters.stages, id];
    return { ...filters, stages };
}
export function toggleGcFilter(filters, name) {
    const gcs = filters.gcs.includes(name)
        ? filters.gcs.filter((gc) => gc !== name)
        : [...filters.gcs, name];
    return { ...filters, gcs };
}
