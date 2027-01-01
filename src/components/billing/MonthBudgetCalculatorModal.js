import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import { blendedCostRate, defaultCalculatorLaborRates, deriveMonthCalculatorTotals, formatInputValue, formatMoney0, formatPct0, hoursPercentComplete, monthPocBillable, newCalculatorLaborRateId, parseMoney, pocBillableAmount, } from "../../lib/manpowerCalculator";
import { formatHoursCompact, formatManWeeksCompact } from "../../lib/manpowerHours";
import { getMonthMaterialCost, withCalculatorLaborRates, withMonthMaterialCost, } from "../../types/projectBilling";
export function MonthBudgetCalculatorModal({ billing, monthKey, monthLabel, plannedHours, cumulativeHours, prevCumulativeHours, totalPlannedHours, contractValue, materialBudget, materialEnteredOtherMonths, orderedThisMonth = 0, orderedTotal = 0, onPersistQuiet, onClose, }) {
    const billingRef = useRef(billing);
    billingRef.current = billing;
    const [rates, setRates] = useState(() => billing.calculatorLaborRates);
    const [materialCostDraft, setMaterialCostDraft] = useState(() => formatInputValue(getMonthMaterialCost(billing, monthKey)));
    const ratesSaveTimer = useRef(null);
    const ratesRef = useRef(rates);
    ratesRef.current = rates;
    useEffect(() => {
        setMaterialCostDraft(formatInputValue(getMonthMaterialCost(billing, monthKey)));
    }, [billing, monthKey]);
    useEffect(() => {
        setRates(billing.calculatorLaborRates);
    }, [billing.calculatorLaborRates]);
    useEffect(() => {
        return () => {
            if (ratesSaveTimer.current) {
                clearTimeout(ratesSaveTimer.current);
                ratesSaveTimer.current = null;
                void onPersistQuiet(withCalculatorLaborRates(billingRef.current, ratesRef.current));
            }
        };
    }, [onPersistQuiet]);
    const materialCost = useMemo(() => parseMoney(materialCostDraft), [materialCostDraft]);
    const percentComplete = hoursPercentComplete(cumulativeHours, totalPlannedHours);
    const monthBillable = monthPocBillable(contractValue, prevCumulativeHours, cumulativeHours, totalPlannedHours);
    const earnedToDate = pocBillableAmount(contractValue, percentComplete);
    const totals = deriveMonthCalculatorTotals(plannedHours, rates, materialCost + orderedThisMonth, monthBillable);
    const marginPct = totals.billable > 0 ? (totals.margin / totals.billable) * 100 : 0;
    const materialEnteredAll = materialEnteredOtherMonths + materialCost;
    const materialLeft = materialBudget > 0 ? materialBudget - materialEnteredAll - orderedTotal : 0;
    async function commitMaterial(raw) {
        const amount = parseMoney(raw);
        const current = getMonthMaterialCost(billingRef.current, monthKey);
        setMaterialCostDraft(formatInputValue(amount));
        if (amount === current)
            return;
        await onPersistQuiet(withMonthMaterialCost(billingRef.current, monthKey, amount));
    }
    async function persistRatesNow(next) {
        if (ratesSaveTimer.current) {
            clearTimeout(ratesSaveTimer.current);
            ratesSaveTimer.current = null;
        }
        ratesRef.current = next;
        setRates(next);
        await onPersistQuiet(withCalculatorLaborRates(billingRef.current, next));
    }
    function queuePersistRates(next) {
        ratesRef.current = next;
        setRates(next);
        if (ratesSaveTimer.current)
            clearTimeout(ratesSaveTimer.current);
        ratesSaveTimer.current = setTimeout(() => {
            ratesSaveTimer.current = null;
            void onPersistQuiet(withCalculatorLaborRates(billingRef.current, ratesRef.current));
        }, 400);
    }
    function patchRate(id, patch) {
        queuePersistRates(rates.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    }
    function num(value) {
        const n = Number(value);
        return Number.isFinite(n) && n >= 0 ? n : 0;
    }
    const marginLabel = totals.billable > 0
        ? `${formatMoney0(totals.margin)} · ${formatPct0(marginPct)}`
        : formatMoney0(totals.margin);
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack billing-month-calculator-modal", role: "dialog", "aria-labelledby": "billing-month-calculator-title", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsxs("h2", { id: "billing-month-calculator-title", className: "billing-card-title", children: [monthLabel, " \u2014 cost calculator"] }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: onClose, children: "Close" })] }), _jsx("p", { className: "muted small billing-manpower-caption", children: "Labor uses Cost/hr. Billable = contract \u00D7 % complete. Enter this month\u2019s material to split the budget total. Saved with the project." }), _jsxs("div", { className: "billing-calc-stat-strip", children: [_jsxs("div", { className: "billing-calc-stat-tile", children: [_jsx("span", { className: "billing-calc-stat-label", children: "Planned" }), _jsx("strong", { className: "billing-calc-stat-value", children: formatHoursCompact(plannedHours) }), _jsxs("span", { className: "billing-calc-stat-sub muted", children: [formatManWeeksCompact(plannedHours), " man-weeks"] })] }), _jsxs("div", { className: "billing-calc-stat-tile", children: [_jsx("span", { className: "billing-calc-stat-label", children: "Cost/hr" }), _jsx("strong", { className: "billing-calc-stat-value", children: formatMoney0(blendedCostRate(rates)) })] }), _jsxs("div", { className: "billing-calc-stat-tile", children: [_jsx("span", { className: "billing-calc-stat-label", children: "% complete" }), _jsx("strong", { className: "billing-calc-stat-value", children: totalPlannedHours > 0 ? formatPct0(percentComplete) : "—" }), _jsxs("span", { className: "billing-calc-stat-sub muted", children: ["earned ", formatMoney0(earnedToDate)] })] }), _jsxs("div", { className: "billing-calc-stat-tile", children: [_jsx("span", { className: "billing-calc-stat-label", children: "Material budget" }), _jsx("strong", { className: "billing-calc-stat-value", children: formatMoney0(materialBudget) }), _jsx("span", { className: "billing-calc-stat-sub muted", children: materialBudget > 0
                                        ? `${orderedTotal > 0 ? `ordered ${formatMoney0(orderedTotal)} · ` : ""}entered ${formatMoney0(materialEnteredAll)} · left ${formatMoney0(materialLeft)}`
                                        : "from Budget Maker" })] })] }), _jsxs("div", { className: "billing-calc-ledger", role: "table", "aria-label": "Cost and billable", children: [_jsxs("div", { className: "billing-calc-ledger-row billing-calc-ledger-row--head", role: "row", children: [_jsx("span", { className: "billing-calc-ledger-label", role: "columnheader" }), _jsx("span", { className: "billing-calc-ledger-cell", role: "columnheader", children: "Cost" }), _jsx("span", { className: "billing-calc-ledger-cell", role: "columnheader", children: "Billable" })] }), _jsxs("div", { className: "billing-calc-ledger-row", role: "row", children: [_jsx("span", { className: "billing-calc-ledger-label", role: "rowheader", children: "Labor" }), _jsx("span", { className: "billing-calc-ledger-cell billing-calc-ledger-value", role: "cell", children: formatMoney0(totals.laborCost) }), _jsx("span", { className: "billing-calc-ledger-cell billing-calc-ledger-value muted", role: "cell", children: "\u2014" })] }), _jsxs("div", { className: "billing-calc-ledger-row billing-calc-ledger-row--material", role: "row", children: [_jsx("span", { className: "billing-calc-ledger-label", role: "rowheader", children: "Material" }), _jsxs("span", { className: "billing-calc-ledger-cell", role: "cell", children: [_jsx("input", { type: "number", min: 0, step: 100, className: "billing-calc-ledger-input", value: materialCostDraft, placeholder: "0", "aria-label": orderedThisMonth > 0 ? "Extra material cost for this month" : "Material cost for this month", onChange: (e) => setMaterialCostDraft(e.target.value), onBlur: (e) => {
                                                void commitMaterial(e.target.value);
                                            }, onKeyDown: (e) => {
                                                if (e.key === "Enter")
                                                    e.currentTarget.blur();
                                            } }), orderedThisMonth > 0 ? (_jsxs("span", { className: "muted small", children: ["Orders placed this month ", formatMoney0(orderedThisMonth)] })) : null] }), _jsx("span", { className: "billing-calc-ledger-cell billing-calc-ledger-value muted", role: "cell", children: "\u2014" })] }), _jsxs("div", { className: "billing-calc-ledger-row billing-calc-ledger-row--total", role: "row", children: [_jsx("span", { className: "billing-calc-ledger-label", role: "rowheader", children: "Month total" }), _jsx("span", { className: "billing-calc-ledger-cell billing-calc-ledger-value", role: "cell", children: formatMoney0(totals.cost) }), _jsx("span", { className: "billing-calc-ledger-cell billing-calc-ledger-value", role: "cell", children: formatMoney0(totals.billable) })] })] }), _jsxs("div", { className: "billing-calc-margin-bar", role: "status", children: [_jsx("span", { className: "billing-calc-margin-label", children: "Margin" }), _jsx("strong", { className: "billing-calc-margin-value", children: marginLabel })] }), _jsxs("details", { className: "billing-calc-rates", children: [_jsxs("summary", { className: "billing-calc-rates-summary", children: [_jsx("span", { className: "billing-calc-rates-chevron", "aria-hidden": "true" }), "Labor rates (", rates.length, " ", rates.length === 1 ? "class" : "classes", ")"] }), _jsxs("div", { className: "billing-calc-rates-body stack", children: [_jsx("div", { className: "billing-calc-rates-table-wrap", children: _jsxs("table", { className: "billing-calc-rates-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "billing-calc-rates-class-col", children: "Class" }), _jsx("th", { className: "num", children: "Cost/hr" }), _jsx("th", {})] }) }), _jsx("tbody", { children: rates.map((r) => (_jsxs("tr", { children: [_jsx("td", { className: "billing-calc-rates-class-col", children: _jsx("input", { className: "billing-calc-rates-class-input", value: r.className, placeholder: "Class name", onChange: (e) => patchRate(r.id, { className: e.target.value }) }) }), _jsx("td", { children: _jsx("input", { type: "number", min: 0, className: "billing-calc-rates-num-input", value: r.costRate === 0 ? "" : r.costRate, placeholder: "0", onChange: (e) => patchRate(r.id, { costRate: num(e.target.value) }) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-small billing-calc-rates-remove", onClick: () => {
                                                                    void persistRatesNow(rates.filter((x) => x.id !== r.id));
                                                                }, "aria-label": "Remove class", children: "Remove" }) })] }, r.id))) })] }) }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => {
                                                void persistRatesNow([
                                                    ...rates,
                                                    { id: newCalculatorLaborRateId(), className: "", costRate: 0 },
                                                ]);
                                            }, children: "Add class" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => {
                                                void persistRatesNow(defaultCalculatorLaborRates());
                                            }, children: "Reset to defaults" })] })] })] })] }) }));
}
