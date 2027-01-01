import { CORE_JOB_SETUP_FIELD_COUNT, jobSetupStatus } from "./jobInfoCompleteness";
import { resolvePaintTracker } from "./fieldTrackerProject";
import { daysUntilIso, effectiveDueDateIso, itemNeedsAttention, parseDashboardStartupItems, prelimNeedsStartDate, shortAttentionLabel, startupItemsProgress, } from "./projectStartupItems";
import { parseProjectTradeData } from "../types/tradeDocuments";
export { paintPackageRevisionNumber, paintSubmittalPipelineSteps, } from "./submittalPipeline";
export function resolveDashboardPaintTracker(project) {
    return resolvePaintTracker(parseProjectTradeData(project.data));
}
export function paintSubmittalStageLabel(tracker) {
    if (tracker.noPaint && tracker.matchExisting)
        return "Match Existing";
    if (tracker.noPaint)
        return "Not Needed";
    if (tracker.approved)
        return "Approved";
    if (tracker.revision)
        return "Revision";
    if (tracker.submittedForApproval)
        return "Submitted";
    if (tracker.submittalOrdered)
        return "Ordered";
    return "Not started";
}
export function paintTrackerFlagsLabel(tracker) {
    const flags = paintTrackerActiveFlags(tracker);
    return flags.length ? flags.join(", ") : "None";
}
export function paintTrackerActiveFlags(tracker) {
    const flags = [];
    if (tracker.matchExisting)
        flags.push("Match existing");
    if (tracker.nightsWeekends)
        flags.push("Nights");
    if (tracker.noPaint)
        flags.push("Not Needed");
    return flags;
}
export function buildAttentionItems(project, startupItems) {
    const { missing } = jobSetupStatus(project);
    const setupItems = missing.map((label) => ({
        id: `setup-${label.toLowerCase().replace(/\s+/g, "-")}`,
        label,
        kind: "setup",
    }));
    const checklistItems = [];
    for (const item of startupItems.items) {
        if (!itemNeedsAttention(item, project.jobInfo))
            continue;
        const due = effectiveDueDateIso(item, project.jobInfo);
        const days = due ? daysUntilIso(due) : null;
        checklistItems.push({
            id: `startup-${item.id}`,
            label: shortAttentionLabel(item, project.jobInfo),
            kind: "startup-item",
            itemId: item.id,
            group: item.group,
            openJobSetup: prelimNeedsStartDate(item, project.jobInfo),
            sortDays: days ?? Number.MAX_SAFE_INTEGER,
        });
    }
    checklistItems.sort((a, b) => (a.sortDays ?? Number.MAX_SAFE_INTEGER) - (b.sortDays ?? Number.MAX_SAFE_INTEGER));
    return [...checklistItems, ...setupItems];
}
export function jobSetupStepCounts(project) {
    const { missing } = jobSetupStatus(project);
    return {
        done: CORE_JOB_SETUP_FIELD_COUNT - missing.length,
        total: CORE_JOB_SETUP_FIELD_COUNT,
    };
}
export function startupTaskCounts(startupItems) {
    return startupItemsProgress(startupItems);
}
export { parseDashboardStartupItems };
