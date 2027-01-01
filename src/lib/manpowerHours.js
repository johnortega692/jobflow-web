import { hoursToManWeeks, manpowerWeekStarts, weekTotalHours } from "./manpowerCalendar";
import { buildManpowerPeriods, formatMonthPeriodLabel } from "./manpowerPeriods";
export function deriveWeekHours(billing, weekStartIso) {
    const hours = weekTotalHours(billing.manpowerCells, weekStartIso);
    return { weekStartIso, hours, manWeeks: hoursToManWeeks(hours) };
}
export function deriveMonthlyHours(billing, weekStarts, phaseIds) {
    const periods = buildManpowerPeriods("month", weekStarts);
    return periods.map((period) => {
        const hours = period.weekStartIsos.reduce((sum, w) => sum + weekTotalHours(billing.manpowerCells, w, phaseIds), 0);
        return {
            key: period.key,
            label: period.label,
            weekStartIsos: period.weekStartIsos,
            hours,
            manWeeks: hoursToManWeeks(hours),
        };
    });
}
export function monthBeyondContract(weekStartIsos, allWeekStarts, contractEndWeekIndex) {
    if (contractEndWeekIndex === null || weekStartIsos.length === 0)
        return false;
    return weekStartIsos.every((w) => {
        const idx = allWeekStarts.indexOf(w);
        return idx > contractEndWeekIndex;
    });
}
export function currentMonthKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}`;
}
export function currentMonthLabel() {
    return formatMonthPeriodLabel(currentMonthKey());
}
export function manpowerHoursContext(billing, projectStartIso, projectEndIso) {
    const { weekStarts, contractEndWeekIndex } = manpowerWeekStarts(projectStartIso, projectEndIso, billing.manpowerCells, billing.manpowerWeekCount);
    return {
        weekStarts,
        contractEndWeekIndex,
        weeks: weekStarts.map((w) => deriveWeekHours(billing, w)),
        months: deriveMonthlyHours(billing, weekStarts),
    };
}
export function sumHoursThroughMonth(months, throughMonthKey) {
    return months.filter((m) => m.key <= throughMonthKey).reduce((sum, m) => sum + m.hours, 0);
}
export function hoursToDateFromCalendar(billing, projectStartIso, projectEndIso, throughMonthKey = currentMonthKey()) {
    const { months } = manpowerHoursContext(billing, projectStartIso, projectEndIso);
    return sumHoursThroughMonth(months, throughMonthKey);
}
export function formatHoursCompact(hours) {
    if (hours <= 0)
        return "—";
    return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}
export function formatManWeeksCompact(hours) {
    if (hours <= 0)
        return "—";
    return hoursToManWeeks(hours).toFixed(1);
}
