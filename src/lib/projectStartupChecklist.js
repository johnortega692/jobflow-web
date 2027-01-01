import { PROJECT_STARTUP_STEPS, } from "../config/projectStartupChecklist";
import { anyManpowerBudgetPushed } from "./budgetManpowerPush";
import { projectHasWallcovering } from "./jobInfo";
import { normalizeBudgetMaker } from "../types/budgetMaker";
import { startupGroupAllComplete } from "./projectStartupItems.js";
export function defaultStartupChecklist() {
    return Object.fromEntries(PROJECT_STARTUP_STEPS.map((s) => [s.id, false]));
}
export function parseStartupChecklist(raw) {
    const base = defaultStartupChecklist();
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return base;
    const o = raw;
    for (const step of PROJECT_STARTUP_STEPS) {
        if (typeof o[step.id] === "boolean")
            base[step.id] = o[step.id];
    }
    return base;
}
/**
 * Project Startup Autodesk / Billing groups drive System Setup Autodesk and Budget.
 * Completing every enabled item in the group marks the matching step done.
 */
export function withSystemSetupFromStartupGroups(checklist, items) {
    const autodeskDone = startupGroupAllComplete(items, "autodesk");
    const billingDone = startupGroupAllComplete(items, "billing");
    const autodesk_plans = autodeskDone || checklist.autodesk_plans;
    const budget_done = billingDone || checklist.budget_done;
    if (autodesk_plans === checklist.autodesk_plans && budget_done === checklist.budget_done) {
        return checklist;
    }
    return { ...checklist, autodesk_plans, budget_done };
}
/** Keep System Setup Autodesk / Budget in sync when those Project Startup groups change. */
export function systemSetupAfterStartupGroupToggle(checklist, items, group) {
    if (group === "autodesk") {
        const autodesk_plans = startupGroupAllComplete(items, "autodesk");
        if (autodesk_plans === checklist.autodesk_plans)
            return checklist;
        return { ...checklist, autodesk_plans };
    }
    if (group === "billing") {
        const budget_done = startupGroupAllComplete(items, "billing");
        if (budget_done === checklist.budget_done)
            return checklist;
        return { ...checklist, budget_done };
    }
    return checklist;
}
/**
 * System setup Hours follows Budget Maker → Push to Manpower.
 * Live overlay so already-pushed jobs show checked without a re-push.
 */
export function withFieldHoursFromBudgetPush(checklist, projectData) {
    if (checklist.field_has_hours)
        return checklist;
    const blob = projectData && typeof projectData === "object" && !Array.isArray(projectData)
        ? projectData
        : {};
    const budget = normalizeBudgetMaker(blob.budget_maker);
    if (!anyManpowerBudgetPushed(budget))
        return checklist;
    return { ...checklist, field_has_hours: true };
}
/** Samples step only when Job Setup → wallcovering contract toggle is on. */
export function startupStepIsVisible(step, jobInfo) {
    if (step.id === "brushouts_ordered")
        return false;
    if (step.id === "wc_samples_ordered") {
        return projectHasWallcovering(jobInfo);
    }
    if ("requiresWallcovering" in step && step.requiresWallcovering) {
        return projectHasWallcovering(jobInfo);
    }
    return true;
}
export function visibleStartupSteps(jobInfo) {
    return PROJECT_STARTUP_STEPS.filter((s) => startupStepIsVisible(s, jobInfo));
}
export function startupChecklistProgress(checklist, jobInfoComplete, jobInfo) {
    const steps = visibleStartupSteps(jobInfo);
    const manualDone = steps.filter((s) => checklist[s.id]).length;
    const done = manualDone + (jobInfoComplete ? 1 : 0);
    const total = steps.length + 1;
    return { done, total, allDone: done === total };
}
/** Clear wallcovering-only steps when the contract toggle is turned off. */
export function startupChecklistForJobInfo(checklist, jobInfo) {
    if (projectHasWallcovering(jobInfo))
        return checklist;
    if (!checklist.wc_samples_ordered)
        return checklist;
    return { ...checklist, wc_samples_ordered: false };
}
