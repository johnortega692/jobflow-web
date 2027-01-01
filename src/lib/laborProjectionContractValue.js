import { bucketIsLabor, bucketIsMaterial, bucketMetrics, isExcludedFromFieldHoursTotal } from "./budgetMakerCore";
import { budgetProfileValues } from "./jobInfo";
import { parseMoney } from "./manpowerCalculator";
import { defaultBudgetLibrary } from "../types/budgetMaker";
/** Sum of contract sell values used for Labor Projection % complete billable. */
export function resolveLaborProjectionContractValue(project, budget, contracts) {
    let sum = 0;
    for (const c of contracts) {
        const fromSlice = budget.by_contract?.[c]?.grand_total?.trim() ?? "";
        const fromProfile = budgetProfileValues(project, c).grandTotal.trim();
        sum += parseMoney(fromSlice || fromProfile);
    }
    if (sum > 0)
        return sum;
    const active = budget.grand_total.trim() || budgetProfileValues(project, budget.contract).grandTotal.trim();
    return parseMoney(active);
}
function contractBudgetSlice(budget, contract) {
    if (budget.contract === contract) {
        return { lines: budget.lines, buckets: budget.buckets };
    }
    const slice = budget.by_contract?.[contract];
    return { lines: slice?.lines ?? [], buckets: slice?.buckets ?? [] };
}
/** Sum of Budget Maker labor bucket amounts. Material, equipment, Super 990, and other types stay out. */
export function resolveLaborProjectionLaborCost(budget, contracts, lib = defaultBudgetLibrary()) {
    const list = contracts.length ? contracts : [budget.contract];
    let sum = 0;
    for (const c of list) {
        const { lines, buckets } = contractBudgetSlice(budget, c);
        buckets.forEach((bucket, i) => {
            if (!bucketIsLabor(bucket, lib))
                return;
            if (isExcludedFromFieldHoursTotal(bucket.cost_code))
                return;
            sum += bucketMetrics(i, lines).amount;
        });
    }
    return sum;
}
/** Sum of Budget Maker material bucket amounts for Labor Projection months. */
export function resolveLaborProjectionMaterialCost(budget, contracts, lib = defaultBudgetLibrary()) {
    const list = contracts.length ? contracts : [budget.contract];
    let sum = 0;
    for (const c of list) {
        const { lines, buckets } = contractBudgetSlice(budget, c);
        buckets.forEach((bucket, i) => {
            if (!bucketIsMaterial(bucket, lib))
                return;
            sum += bucketMetrics(i, lines).amount;
        });
    }
    return sum;
}
