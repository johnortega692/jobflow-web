export function manpowerPushForContract(draft, contract) {
    const perContract = draft.manpower_budget_pushes?.[contract];
    if (perContract?.pushed_at)
        return perContract;
    if (contract === "paint" && draft.manpower_budget_pushed_at) {
        return {
            pushed_at: draft.manpower_budget_pushed_at,
            hours: draft.manpower_budget_hours ?? 0,
            include_supervision: draft.manpower_budget_include_supervision,
        };
    }
    return undefined;
}
export function contractManpowerAlreadyPushed(draft, contract) {
    return Boolean(manpowerPushForContract(draft, contract)?.pushed_at);
}
/** True when any contract has pushed budget hours to Manpower. */
export function anyManpowerBudgetPushed(draft) {
    if (!draft)
        return false;
    if (draft.manpower_budget_pushed_at)
        return true;
    const pushes = draft.manpower_budget_pushes;
    if (!pushes)
        return false;
    return Object.values(pushes).some((record) => Boolean(record?.pushed_at));
}
export function patchManpowerPushForContract(draft, contract, record) {
    const next = {
        ...draft,
        manpower_budget_pushes: {
            ...draft.manpower_budget_pushes,
            [contract]: record,
        },
    };
    if (contract === "paint") {
        next.manpower_budget_pushed_at = record.pushed_at;
        next.manpower_budget_hours = record.hours;
        next.manpower_budget_include_supervision = record.include_supervision;
    }
    return next;
}
