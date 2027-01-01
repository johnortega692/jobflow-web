/** Checkbox / chip labels shared by RFI editor and PDF output. */
export const RFI_REASON_LABELS = {
    reason_insufficient: "Insufficient information",
    reason_conflict: "Conflict in documents",
    reason_alternate: "Alternate proposed",
};
export const RFI_ACTION_LABELS = {
    action_clarification: "Clarification",
    action_direction: "Direction",
    action_approval: "Approval",
};
export const RFI_IMPACT_OPTIONS = [
    { value: "no_change", label: "No change" },
    { value: "increase", label: "Increase" },
    { value: "decrease", label: "Decrease" },
    { value: "tbd", label: "Unknown / TBD" },
];
const IMPACT_PRINT_LABEL = {
    no_change: "no change",
    increase: "increase",
    decrease: "decrease",
    tbd: "TBD",
};
export function rfiCheckboxChecked(form, key) {
    return Boolean(form[key]);
}
/** True when legacy cost/schedule text is empty or a TBD placeholder. */
export function isRfiImpactAmountPlaceholder(value) {
    const t = value.trim();
    return !t || t.toUpperCase() === "TBD";
}
export function rfiCostImpact(form) {
    if (form.effect_increase_cost)
        return "increase";
    if (form.effect_decrease_cost)
        return "decrease";
    if (form.effect_unknown_cost)
        return "tbd";
    return "no_change";
}
export function rfiScheduleImpact(form) {
    if (form.effect_increase_time)
        return "increase";
    if (form.effect_decrease_time)
        return "decrease";
    if (form.effect_unknown_time)
        return "tbd";
    return "no_change";
}
export function rfiCostImpactFlags(choice) {
    return {
        effect_increase_cost: choice === "increase",
        effect_decrease_cost: choice === "decrease",
        effect_unknown_cost: choice === "tbd",
    };
}
export function rfiScheduleImpactFlags(choice) {
    return {
        effect_increase_time: choice === "increase",
        effect_decrease_time: choice === "decrease",
        effect_unknown_time: choice === "tbd",
    };
}
/** Coerce legacy multi-select effect flags + TBD text amounts into the single-select impact model. */
export function normalizeRfiImpactFields(form) {
    const cost = rfiCostImpact(form);
    const schedule = rfiScheduleImpact(form);
    return {
        ...form,
        ...rfiCostImpactFlags(cost),
        ...rfiScheduleImpactFlags(schedule),
        cost_change: isRfiImpactAmountPlaceholder(form.cost_change) ? "" : form.cost_change,
        sched_change: isRfiImpactAmountPlaceholder(form.sched_change) ? "" : form.sched_change,
    };
}
function formatImpactPart(label, choice, amount, kind) {
    const choiceLabel = IMPACT_PRINT_LABEL[choice];
    const amt = amount.trim();
    if ((choice === "increase" || choice === "decrease") && amt) {
        if (kind === "cost")
            return `${label}: ${choiceLabel} (${amt} est.)`;
        return `${label}: ${choiceLabel} (${amt} days)`;
    }
    return `${label}: ${choiceLabel}`;
}
/** Single impact summary line for PDF / print (replaces probable-effect checkboxes). */
export function formatRfiImpactSummary(form) {
    return [
        formatImpactPart("Cost", rfiCostImpact(form), form.cost_change, "cost"),
        formatImpactPart("Schedule", rfiScheduleImpact(form), form.sched_change, "schedule"),
    ].join(" · ");
}
