const HOURS_PER_CREW_DAY = 8;

export type WorkingSpanCell = {
  weekStartIso: string;
  hours: number;
  dayHours?: number[];
};

export type PlannedWorkingSpan = {
  /** Dates that have manpower. Each date counts once. */
  days: number;
  /** Week columns whose weekly hours total is above zero. */
  weeks: number;
};

function spanHours(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function spanBound(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  return trimmed;
}

function weekDayIsos(mondayIso: string): string[] {
  return Array.from({ length: 7 }, (_, index) => {
    const [year, month, day] = mondayIso.split("-").map(Number);
    const date = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
    date.setDate(date.getDate() + index);
    const nextMonth = String(date.getMonth() + 1).padStart(2, "0");
    const nextDay = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${nextMonth}-${nextDay}`;
  });
}

/**
 * Working days and weeks from the weekly hours grid.
 * A day counts once when any phase has manpower on it. Holidays, rain, and delays do not count.
 * A week with only a week total estimates ceil(hours / (plan crew × 8)) days, capped at that
 * week's open weekdays inside the project dates.
 */
export function plannedWorkingSpan(input: {
  cells: WorkingSpanCell[];
  weekStarts: string[];
  projectStartIso: string;
  projectEndIso: string;
  holidays?: string[];
  rainDays?: string[];
  delayDays?: string[];
  planJourneymen: number;
}): PlannedWorkingSpan {
  const start = spanBound(input.projectStartIso);
  const end = spanBound(input.projectEndIso);
  const blocked = new Set([...(input.holidays ?? []), ...(input.rainDays ?? []), ...(input.delayDays ?? [])]);
  const inProject = (iso: string) => (!start || iso >= start) && (!end || iso <= end);
  const crew = Math.round(Number.isFinite(input.planJourneymen) ? Math.max(0, input.planJourneymen) : 0);
  const dates = new Set<string>();
  let weeks = 0;

  for (const week of input.weekStarts) {
    const weekCells = input.cells.filter((cell) => cell.weekStartIso === week);
    const weekHours = weekCells.reduce((sum, cell) => sum + (spanHours(cell.hours) ? cell.hours : 0), 0);
    const hasDayPlan = weekCells.some(
      (cell) => Array.isArray(cell.dayHours) && cell.dayHours.some((hours) => spanHours(hours)),
    );
    if (weekHours <= 0 && !hasDayPlan) continue;
    weeks += 1;

    if (hasDayPlan) {
      const isos = weekDayIsos(week);
      const dayCount = Math.max(
        ...weekCells.map((cell) => (Array.isArray(cell.dayHours) ? cell.dayHours.length : 0)),
        0,
      );
      for (let day = 0; day < dayCount && day < isos.length; day += 1) {
        const iso = isos[day]!;
        const on = weekCells.some((cell) => spanHours(cell.dayHours?.[day] ?? 0));
        if (on && !blocked.has(iso)) dates.add(iso);
      }
      continue;
    }

    if (crew <= 0 || weekHours <= 0) continue;
    const openDays = weekDayIsos(week)
      .slice(0, 5)
      .filter((iso) => inProject(iso) && !blocked.has(iso));
    const estimate = Math.ceil(weekHours / (crew * HOURS_PER_CREW_DAY));
    const count = Math.min(openDays.length, Math.max(0, estimate));
    for (let index = 0; index < count; index += 1) dates.add(openDays[index]!);
  }

  return { days: dates.size, weeks };
}
