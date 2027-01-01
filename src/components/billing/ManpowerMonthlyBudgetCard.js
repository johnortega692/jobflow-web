import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import { manpowerEndDateHint, manpowerWeekStarts, } from "../../lib/manpowerCalendar";
import { blendedCostRate, deriveMonthCalculatorTotals, formatInputValue, formatMoney0, formatPct0, hoursPercentComplete, monthPocBillable, parseMoney, } from "../../lib/manpowerCalculator";
import { currentMonthKey, currentMonthLabel, deriveMonthlyHours, formatHoursCompact, formatManWeeksCompact, monthBeyondContract, } from "../../lib/manpowerHours";
import { formatMonthPeriodLabel } from "../../lib/manpowerPeriods";
import { getMonthBilledAmount, getMonthMaterialCost, withMonthBilledAmount, } from "../../types/projectBilling";
import { ManpowerHeaderCalculatorIcon } from "./ManpowerHeaderPillIcons";
export function ManpowerMonthlyBudgetCard({ billing, projectStartIso, projectEndIso, contractValue, materialBudget, orderedMaterial = null, orderedByMonth = {}, materialTaxPercent = 0, phaseIds, contract, contractLabel, calculatorRevision, onOpenMonth, onPersistQuiet, embedded = false, }) {
    const { weekStarts: weeks, contractEndWeekIndex } = manpowerWeekStarts(projectStartIso, projectEndIso, billing.manpowerCells, billing.manpowerWeekCount);
    const endDateHint = manpowerEndDateHint(projectStartIso, projectEndIso);
    const months = deriveMonthlyHours(billing, weeks, phaseIds);
    const displayMonths = useMemo(() => {
        const byKey = new Map(months.map((month) => [month.key, month]));
        for (const [key, amount] of Object.entries(orderedByMonth)) {
            if (!amount || byKey.has(key))
                continue;
            byKey.set(key, {
                key,
                label: formatMonthPeriodLabel(key),
                weekStartIsos: [],
                hours: 0,
                manWeeks: 0,
            });
        }
        return [...byKey.values()].sort((a, b) => a.key.localeCompare(b.key));
    }, [months, orderedByMonth]);
    const thisMonth = currentMonthKey();
    const laborRates = billing.calculatorLaborRates;
    void calculatorRevision;
    const billingRef = useRef(billing);
    billingRef.current = billing;
    const [billedDrafts, setBilledDrafts] = useState({});
    const [savingBilled, setSavingBilled] = useState(false);
    useEffect(() => {
        setBilledDrafts({});
    }, [contract]);
    const totalHours = displayMonths.reduce((sum, m) => sum + m.hours, 0);
    const costRate = blendedCostRate(laborRates);
    const monthRows = useMemo(() => {
        let running = 0;
        return displayMonths.map((m) => {
            const prev = running;
            running += m.hours;
            const enteredMaterial = getMonthMaterialCost(billing, m.key);
            const ordered = orderedByMonth[m.key] ?? 0;
            const materialCost = enteredMaterial + ordered;
            const pocBillable = monthPocBillable(contractValue, prev, running, totalHours);
            const totals = deriveMonthCalculatorTotals(m.hours, laborRates, materialCost, pocBillable);
            const billedAmount = getMonthBilledAmount(billing, contract, m.key);
            return {
                month: m,
                cumulativeHours: running,
                percentComplete: hoursPercentComplete(running, totalHours),
                laborCost: m.hours * costRate,
                enteredMaterial,
                ordered,
                materialCost,
                billedAmount,
                totals,
            };
        });
    }, [billing, contract, contractValue, costRate, displayMonths, laborRates, orderedByMonth, totalHours]);
    const totalLaborCost = monthRows.reduce((sum, r) => sum + r.laborCost, 0);
    const totalOrdered = monthRows.reduce((sum, r) => sum + r.ordered, 0);
    const totalMaterialEntered = monthRows.reduce((sum, r) => sum + r.enteredMaterial, 0);
    const totalMaterial = totalOrdered + totalMaterialEntered;
    const materialRemaining = materialBudget > 0 ? materialBudget - totalMaterial : 0;
    const totalCost = monthRows.reduce((sum, r) => sum + r.totals.cost, 0);
    const totalBillable = contractValue > 0 && totalHours > 0 ? contractValue : 0;
    const totalBilled = monthRows.reduce((sum, r) => sum + r.billedAmount, 0);
    function billedInputValue(monthKey, stored) {
        if (Object.prototype.hasOwnProperty.call(billedDrafts, monthKey)) {
            return billedDrafts[monthKey] ?? "";
        }
        return formatInputValue(stored);
    }
    async function commitBilled(monthKey, raw) {
        const amount = parseMoney(raw);
        const current = getMonthBilledAmount(billingRef.current, contract, monthKey);
        setBilledDrafts((prev) => {
            const next = { ...prev };
            delete next[monthKey];
            return next;
        });
        if (amount === current)
            return;
        setSavingBilled(true);
        await onPersistQuiet(withMonthBilledAmount(billingRef.current, contract, monthKey, amount));
        setSavingBilled(false);
    }
    function beyondMark(m) {
        return monthBeyondContract(m.weekStartIsos, weeks, contractEndWeekIndex)
            ? " billing-manpower-week-col--beyond-contract"
            : "";
    }
    function monthCurrent(m) {
        return m.key === thisMonth ? " billing-manpower-week-col--current" : "";
    }
    function monthHeaderClass(m) {
        return `billing-manpower-month-col num billing-manpower-month-col--clickable${beyondMark(m)}${monthCurrent(m)}`;
    }
    function monthCellClass(m) {
        return `billing-manpower-month-col num${beyondMark(m)}${monthCurrent(m)}`;
    }
    const monthCount = displayMonths.length + 2;
    function sectionLabel(label) {
        return (_jsx("tr", { className: "lp-month-section", children: _jsx("td", { colSpan: monthCount, children: label }) }));
    }
    return (_jsxs("div", { className: embedded ? "billing-monthly-budget-card" : "card stack billing-card billing-manpower-card billing-budget-card billing-monthly-budget-card", children: [embedded ? null : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsx("h3", { className: "billing-card-title", children: "Monthly hours" }), _jsxs("span", { className: "muted small", children: [formatHoursCompact(totalHours), " hrs \u00B7 ", formatManWeeksCompact(totalHours), " man-wks", totalBillable > 0 || totalCost > 0 ? (_jsxs(_Fragment, { children: [" \u00B7 Billable ", formatMoney0(totalBillable), " \u00B7 cost ", formatMoney0(totalCost)] })) : null, totalBilled > 0 ? _jsxs(_Fragment, { children: [" \u00B7 Billed ", formatMoney0(totalBilled)] }) : null, savingBilled ? _jsx(_Fragment, { children: " \u00B7 saving\u2026" }) : null] })] }), endDateHint ? (_jsx("p", { className: "banner banner-warn billing-manpower-end-hint", children: endDateHint })) : (_jsxs("p", { className: "muted small billing-manpower-caption", children: ["current month: ", currentMonthLabel(), contractLabel ? _jsxs(_Fragment, { children: [" \u00B7 ", contractLabel] }) : null, contractValue > 0 ? (_jsxs(_Fragment, { children: [" \u00B7 Billable = contract \u00D7 % complete (", formatMoney0(contractValue), ")"] })) : (_jsx(_Fragment, { children: " \u00B7 Set Budget Maker grand total to show billable" })), materialBudget > 0 ? (_jsxs(_Fragment, { children: [" ", "\u00B7 Material budget ", formatMoney0(materialBudget), orderedMaterial != null ? (_jsxs(_Fragment, { children: [" ", "\u00B7 ordered ", formatMoney0(orderedMaterial), materialTaxPercent > 0 ? " incl. tax" : ""] })) : null, totalMaterial > 0 ? (_jsxs(_Fragment, { children: [totalMaterialEntered > 0 ? (_jsxs(_Fragment, { children: [" ", "\u00B7 entered ", formatMoney0(totalMaterialEntered)] })) : null, materialRemaining !== 0 ? (_jsxs(_Fragment, { children: [" \u00B7 left ", formatMoney0(materialRemaining)] })) : (_jsx(_Fragment, { children: " \u00B7 fully allocated" }))] })) : (_jsx(_Fragment, { children: " \u2014 enter by month" }))] })) : null] }))] })), _jsx("div", { className: "billing-manpower-scroll", tabIndex: 0, "aria-label": "Monthly hours \u2014 scroll horizontally", children: _jsxs("table", { className: "billing-manpower-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "billing-manpower-sticky billing-manpower-phase-col", children: "Row" }), displayMonths.map((m) => (_jsx("th", { className: monthHeaderClass(m), children: _jsxs("button", { type: "button", className: `billing-manpower-header-pill${m.key === thisMonth ? " billing-manpower-header-pill--current" : ""}`, onClick: () => onOpenMonth(m), title: `Calculate cost & billable for ${m.label}`, "aria-label": `Open cost calculator for ${m.label}`, children: [_jsx(ManpowerHeaderCalculatorIcon, {}), m.label] }) }, m.key))), _jsx("th", { className: "billing-manpower-sticky billing-manpower-total-col num", children: "Total" })] }) }), _jsxs("tbody", { children: [sectionLabel("Hours"), _jsxs("tr", { children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", children: "Planned (hrs)" }), displayMonths.map((m) => (_jsx("td", { className: monthCellClass(m), children: formatHoursCompact(m.hours) }, m.key))), _jsx("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: formatHoursCompact(totalHours) })] }), _jsxs("tr", { children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", children: "Man-weeks" }), displayMonths.map((m) => (_jsx("td", { className: monthCellClass(m), children: formatManWeeksCompact(m.hours) }, m.key))), _jsx("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: formatManWeeksCompact(totalHours) })] }), _jsxs("tr", { children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", children: "Cumulative hrs" }), monthRows.map((r) => (_jsx("td", { className: monthCellClass(r.month), children: formatHoursCompact(r.cumulativeHours) }, r.month.key))), _jsx("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: formatHoursCompact(totalHours) })] }), _jsxs("tr", { children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", children: "% complete" }), monthRows.map((r) => (_jsx("td", { className: monthCellClass(r.month), children: totalHours > 0 ? formatPct0(r.percentComplete) : "—" }, r.month.key))), _jsx("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: totalHours > 0 ? formatPct0(100) : "—" })] }), sectionLabel("Cost"), _jsxs("tr", { children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", children: "Labor (calc)" }), monthRows.map((r) => (_jsx("td", { className: monthCellClass(r.month), children: _jsx("button", { type: "button", className: "billing-budget-value-button", onClick: () => onOpenMonth(r.month), title: `Edit labor rate for ${r.month.label}`, children: formatMoney0(r.laborCost) }) }, r.month.key))), _jsx("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: formatMoney0(totalLaborCost) })] }), _jsxs("tr", { children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", title: "Orders placed that month, including tax", children: "Material" }), monthRows.map((r) => {
                                            const detail = [
                                                r.ordered > 0 ? `Orders placed in ${r.month.label}: ${formatMoney0(r.ordered)}` : "",
                                                r.enteredMaterial > 0 ? `Extra entered: ${formatMoney0(r.enteredMaterial)}` : "",
                                            ]
                                                .filter(Boolean)
                                                .join(" · ");
                                            return (_jsx("td", { className: monthCellClass(r.month), children: _jsx("button", { type: "button", className: "billing-budget-value-button", onClick: () => onOpenMonth(r.month), title: detail || `Enter material cost for ${r.month.label}`, children: formatMoney0(r.materialCost) }) }, r.month.key));
                                        }), _jsxs("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: [formatMoney0(totalMaterial), materialBudget > 0 || (orderedMaterial != null && orderedMaterial > 0) ? (_jsxs("span", { className: "muted", style: { display: "block", fontSize: "0.75em", fontWeight: 400 }, children: [materialBudget > 0 ? `of ${formatMoney0(materialBudget)}` : "", orderedMaterial != null && orderedMaterial > 0
                                                            ? `${materialBudget > 0 ? " · " : ""}ordered ${formatMoney0(orderedMaterial)}`
                                                            : ""] })) : null] })] }), _jsxs("tr", { className: "billing-monthly-cost-band--total", children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", children: "Total cost" }), monthRows.map((r) => (_jsx("td", { className: monthCellClass(r.month), children: formatMoney0(r.totals.cost) }, r.month.key))), _jsx("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: formatMoney0(totalCost) })] }), sectionLabel("Billing"), _jsxs("tr", { children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", children: "Billable" }), monthRows.map((r) => (_jsx("td", { className: monthCellClass(r.month), children: _jsx("button", { type: "button", className: "billing-budget-value-button", onClick: () => onOpenMonth(r.month), title: `Billable for ${r.month.label} (contract × % complete)`, children: formatMoney0(r.totals.billable) }) }, r.month.key))), _jsx("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: formatMoney0(totalBillable) })] }), _jsxs("tr", { children: [_jsx("td", { className: "billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label", children: "Billed" }), monthRows.map((r) => (_jsx("td", { className: monthCellClass(r.month), children: _jsx("input", { type: "text", inputMode: "decimal", className: "billing-billed-input", value: billedInputValue(r.month.key, r.billedAmount), placeholder: "\u2014", "aria-label": `Billed to GC for ${r.month.label}`, title: `Amount billed to GC for ${r.month.label}`, onChange: (e) => {
                                                    const v = e.target.value;
                                                    setBilledDrafts((prev) => ({ ...prev, [r.month.key]: v }));
                                                }, onBlur: (e) => {
                                                    void commitBilled(r.month.key, e.target.value);
                                                }, onKeyDown: (e) => {
                                                    if (e.key === "Enter") {
                                                        e.currentTarget.blur();
                                                    }
                                                } }) }, r.month.key))), _jsx("td", { className: "billing-manpower-sticky billing-manpower-total-col num", children: formatMoney0(totalBilled) })] })] })] }) })] }));
}
