/** Manpower cost calculator helpers (formatting, rates, POC billable). */
function newId(prefix) {
    const rand = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    return `${prefix}_${rand}`;
}
export function newCalculatorLaborRateId() {
    return newId("rate");
}
export function defaultCalculatorLaborRates() {
    return [{ id: newCalculatorLaborRateId(), className: "Journeyman", costRate: 45 }];
}
function normalizeRate(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const className = typeof o.className === "string" ? o.className.trim() : "";
    const costRate = num(o.costRate);
    return {
        id: typeof o.id === "string" && o.id.trim() ? o.id.trim() : newCalculatorLaborRateId(),
        className,
        costRate,
    };
}
export function normalizeCalculatorLaborRates(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw.map(normalizeRate).filter((r) => r != null);
}
function num(value) {
    const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    if (!Number.isFinite(n))
        return 0;
    return Math.max(0, n);
}
export function blendedCostRate(rates) {
    if (rates.length === 0)
        return 0;
    return rates.reduce((sum, r) => sum + r.costRate, 0) / rates.length;
}
/** Hours-based % complete (0–100). */
export function hoursPercentComplete(cumulativeHours, totalHours) {
    if (totalHours <= 0)
        return 0;
    return (cumulativeHours / totalHours) * 100;
}
/** Contract value earned at a given hours % complete. */
export function pocBillableAmount(contractValue, percentComplete) {
    if (contractValue <= 0 || percentComplete <= 0)
        return 0;
    return contractValue * (percentComplete / 100);
}
/** Month's earned billable = change in cumulative POC billable. */
export function monthPocBillable(contractValue, prevCumulativeHours, cumulativeHours, totalHours) {
    if (contractValue <= 0 || totalHours <= 0)
        return 0;
    const prev = pocBillableAmount(contractValue, hoursPercentComplete(prevCumulativeHours, totalHours));
    const next = pocBillableAmount(contractValue, hoursPercentComplete(cumulativeHours, totalHours));
    return Math.max(0, next - prev);
}
export function formatMoney0(value) {
    if (!Number.isFinite(value) || value === 0)
        return "—";
    return value.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}
export function formatPct0(value) {
    if (!Number.isFinite(value))
        return "—";
    return `${Math.round(value)}%`;
}
export function parseMoney(raw) {
    const n = Number(raw.replace(/[$,]/g, "").trim());
    return Number.isFinite(n) && n >= 0 ? n : 0;
}
export function formatInputValue(value) {
    return value > 0 ? String(Number(value.toFixed(2))) : "";
}
export function deriveMonthCalculatorTotals(hours, rates, materialCost, pocBillable) {
    const laborCost = hours * blendedCostRate(rates);
    const material = num(materialCost);
    const cost = laborCost + material;
    const billable = num(pocBillable);
    return {
        laborCost,
        materialCost: material,
        cost,
        billable,
        margin: billable - cost,
    };
}
