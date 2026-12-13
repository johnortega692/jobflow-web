import type { CalculatorLaborRate } from "./manpowerCalculator";

function addWeeksIso(mondayIso: string, weeks: number): string {
  const [year, month, day] = mondayIso.split("-").map(Number);
  const date = new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
  date.setDate(date.getDate() + weeks * 7);
  const nextMonth = String(date.getMonth() + 1).padStart(2, "0");
  const nextDay = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${nextMonth}-${nextDay}`;
}

function nonNegative(value: number): number {
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

/** Used when no planned work day yields a crew count. */
export const PLAN_JOURNEYMEN = 4;

const HOURS_PER_PERSON_DAY = 8;
const WEEKDAY_COUNT = 5;

export type PlanCrewCell = {
  weekStartIso: string;
  hours: number;
  dayHours?: number[];
};

function voteCrew(votes: Map<number, number>, crew: number, times = 1): void {
  const people = Math.round(nonNegative(crew));
  if (people <= 0 || times <= 0) return;
  votes.set(people, (votes.get(people) ?? 0) + times);
}

/**
 * Most common whole-person crew across planned work days. Ties keep the smaller crew.
 * A stored day split votes once per day that has hours.
 * A week with only a week total is five equal weekdays, each voting round(week hours / 40).
 */
export function typicalPlanCrew(cells: PlanCrewCell[], weekStarts: string[]): number {
  const votes = new Map<number, number>();
  for (const week of weekStarts) {
    const weekCells = cells.filter((cell) => cell.weekStartIso === week);
    const hasDayPlan = weekCells.some(
      (cell) => Array.isArray(cell.dayHours) && cell.dayHours.some((hours) => hours > 0),
    );
    if (hasDayPlan) {
      const dayCount = Math.max(
        ...weekCells.map((cell) => (Array.isArray(cell.dayHours) ? cell.dayHours.length : 0)),
        0,
      );
      for (let day = 0; day < dayCount; day += 1) {
        let hours = 0;
        for (const cell of weekCells) {
          const value = cell.dayHours?.[day] ?? 0;
          if (value > 0) hours += value;
        }
        voteCrew(votes, hours / HOURS_PER_PERSON_DAY);
      }
      continue;
    }
    const hours = weekCells.reduce((sum, cell) => sum + (cell.hours > 0 ? cell.hours : 0), 0);
    voteCrew(votes, hours / WEEKDAY_COUNT / HOURS_PER_PERSON_DAY, WEEKDAY_COUNT);
  }
  let best = 0;
  let bestVotes = 0;
  for (const [crew, count] of votes) {
    if (count > bestVotes || (count === bestVotes && (best === 0 || crew < best))) {
      best = crew;
      bestVotes = count;
    }
  }
  return best > 0 ? best : PLAN_JOURNEYMEN;
}

export type CrewWhatIf = {
  hours: number;
  cost: number;
  planCost: number;
  savings: number;
  breakEvenDays: number;
  planDays: number;
  /** cost / hours. Zero when the job is zero days, so nothing divides by zero. */
  laborRate: number;
};

/** Plan length in days. Zero when the plan crew size is zero. */
export function planCrewDays(planHours: number, planJourneymen = PLAN_JOURNEYMEN): number {
  const crew = Math.max(0, Math.round(nonNegative(planJourneymen)));
  if (crew === 0) return 0;
  return nonNegative(planHours) / (crew * 8);
}

/** Added people add hours for the days the job takes. Null when nobody is on the crew. */
export function crewWhatIf(input: {
  planHours: number;
  planRate: number;
  journeymen: number;
  apprentices: number;
  apprenticeRate: number;
  days: number;
  planJourneymen?: number;
}): CrewWhatIf | null {
  const journeymen = Math.max(0, Math.round(nonNegative(input.journeymen)));
  const apprentices = Math.max(0, Math.round(nonNegative(input.apprentices)));
  const heads = journeymen + apprentices;
  if (heads === 0) return null;
  const planHours = nonNegative(input.planHours);
  const planRate = nonNegative(input.planRate);
  const apprenticeRate = nonNegative(input.apprenticeRate);
  const days = nonNegative(input.days);
  const planJourneymen = Math.max(0, Math.round(nonNegative(input.planJourneymen ?? PLAN_JOURNEYMEN)));
  const dailyLabor = 8 * (journeymen * planRate + apprentices * apprenticeRate);
  const hours = heads * 8 * days;
  const cost = days * dailyLabor;
  const planCost = planHours * planRate;
  return {
    hours,
    cost,
    planCost,
    savings: planCost - cost,
    breakEvenDays: dailyLabor > 0 ? planCost / dailyLabor : 0,
    planDays: planCrewDays(planHours, planJourneymen),
    laborRate: hours > 0 ? cost / hours : 0,
  };
}

export type CrewSpan = "job" | "weeks" | "days";

export type SpanWeek = {
  hours: number;
  cost: number;
  /** Multiply this week's plan cells by this. 1 when the week is unchanged or empty. */
  scale: number;
};

export type CrewSpanWhatIf = CrewWhatIf & {
  weeks: SpanWeek[];
};

/**
 * The what-if crew covers the whole job, the first N planned weeks, or the first N days.
 * Weeks and days outside that window stay on the plan crew.
 * weekOn picks individual weeks instead of the first N.
 * dayOn picks individual days inside those weeks instead of the first N days.
 * With apprenticesOnly, covered weeks and days keep the plan journeymen and add apprentices.
 */
export function crewSpanWhatIf(input: {
  weekHours: number[];
  planRate: number;
  journeymen: number;
  apprentices: number;
  apprenticeRate: number;
  planJourneymen?: number;
  span: CrewSpan;
  amount: number;
  /** Days and weeks keep the plan journeymen and only add apprentices. */
  apprenticesOnly?: boolean;
  /** When set on a weeks span, true applies the crew to that week. */
  weekOn?: boolean[];
  /** Per-week day hours, Monday through Sunday. Used with dayOn on a days span. */
  dayHours?: number[][];
  /** When set on a days span, true applies the crew to that calendar day. */
  dayOn?: boolean[][];
}): CrewSpanWhatIf | null {
  const journeymen = Math.max(0, Math.round(nonNegative(input.journeymen)));
  const apprentices = Math.max(0, Math.round(nonNegative(input.apprentices)));
  const heads = journeymen + apprentices;
  if (heads === 0) return null;
  const planRate = nonNegative(input.planRate);
  const apprenticeRate = nonNegative(input.apprenticeRate);
  const planJourneymen = Math.max(0, Math.round(nonNegative(input.planJourneymen ?? PLAN_JOURNEYMEN)));
  const weekHours = input.weekHours.map((hours) => nonNegative(hours));
  const planHours = weekHours.reduce((sum, hours) => sum + hours, 0);
  const amount = nonNegative(input.amount);

  if (input.span === "job") {
    const result = crewWhatIf({
      planHours,
      planRate,
      journeymen,
      apprentices,
      apprenticeRate,
      days: amount,
      planJourneymen,
    });
    if (!result) return null;
    const scale = planHours > 0 ? result.hours / planHours : 0;
    return {
      ...result,
      weeks: weekHours.map((hours) => ({
        hours: hours > 0 ? hours * scale : 0,
        cost: hours > 0 ? hours * scale * result.laborRate : 0,
        scale: hours > 0 ? scale : 1,
      })),
    };
  }

  const spanJourneymen = input.apprenticesOnly ? planJourneymen : journeymen;
  const spanHeads = spanJourneymen + apprentices;
  const spanDailyLabor = 8 * (spanJourneymen * planRate + apprentices * apprenticeRate);
  const planDailyCost = planJourneymen * 8 * planRate;
  const weeks: SpanWeek[] = weekHours.map(() => ({ hours: 0, cost: 0, scale: 1 }));

  if (input.span === "weeks") {
    let covered = 0;
    const cover = Math.floor(amount);
    const picked = input.weekOn;
    weekHours.forEach((hours, index) => {
      if (!(hours > 0)) return;
      const useCrew = picked ? picked[index] === true : covered < cover;
      covered += 1;
      if (!useCrew || planJourneymen === 0 || spanHeads === 0) {
        weeks[index] = { hours, cost: hours * planRate, scale: 1 };
        return;
      }
      const nextHours = (hours * spanHeads) / planJourneymen;
      weeks[index] = {
        hours: nextHours,
        cost: (hours / (planJourneymen * 8)) * spanDailyLabor,
        scale: nextHours / hours,
      };
    });
  } else if (input.dayHours) {
    weekHours.forEach((hours, index) => {
      if (planJourneymen === 0 || spanHeads === 0) {
        weeks[index] = { hours, cost: hours * planRate, scale: 1 };
        return;
      }
      const days = input.dayHours?.[index] ?? [];
      const flags = input.dayOn?.[index];
      let nextHours = 0;
      let nextCost = 0;
      let listed = 0;
      days.forEach((dayHours, dayIndex) => {
        const day = nonNegative(dayHours);
        listed += day;
        const useCrew = flags ? flags[dayIndex] === true : day > 0;
        if (day > 0 && useCrew) {
          nextHours += (day * spanHeads) / planJourneymen;
          nextCost += (day / (planJourneymen * 8)) * spanDailyLabor;
        } else {
          nextHours += day;
          nextCost += day * planRate;
        }
      });
      const unlisted = Math.max(0, hours - listed);
      nextHours += unlisted;
      nextCost += unlisted * planRate;
      weeks[index] = {
        hours: nextHours,
        cost: nextCost,
        scale: hours > 0 ? nextHours / hours : 1,
      };
    });
  } else {
    let remaining = amount;
    weekHours.forEach((hours, index) => {
      if (planJourneymen === 0) {
        weeks[index] = { hours, cost: hours * planRate, scale: 1 };
        return;
      }
      const weekDays = hours > 0 ? hours / (planJourneymen * 8) : 0;
      const take = Math.min(remaining, weekDays);
      remaining -= take;
      const unchanged = weekDays - take;
      const nextHours = take * spanHeads * 8 + unchanged * planJourneymen * 8;
      weeks[index] = {
        hours: nextHours,
        cost: take * spanDailyLabor + unchanged * planDailyCost,
        scale: hours > 0 ? nextHours / hours : 1,
      };
    });
    if (remaining > 0.0001 && planJourneymen > 0) {
      let index = weekHours.length - 1;
      while (index >= 0 && !(weekHours[index]! > 0)) index -= 1;
      const extraHours = remaining * spanHeads * 8;
      const extraCost = remaining * spanDailyLabor;
      if (index >= 0) {
        const current = weeks[index]!;
        const base = weekHours[index]!;
        const nextHours = current.hours + extraHours;
        weeks[index] = {
          hours: nextHours,
          cost: current.cost + extraCost,
          scale: nextHours / base,
        };
      } else {
        weeks.push({ hours: extraHours, cost: extraCost, scale: 1 });
      }
    }
  }

  const hours = weeks.reduce((sum, week) => sum + week.hours, 0);
  const cost = weeks.reduce((sum, week) => sum + week.cost, 0);
  const planCost = planHours * planRate;
  return {
    hours,
    cost,
    planCost,
    savings: planCost - cost,
    breakEvenDays: spanDailyLabor > 0 ? planCost / spanDailyLabor : 0,
    planDays: planCrewDays(planHours, planJourneymen),
    laborRate: hours > 0 ? cost / hours : 0,
    weeks,
  };
}

export function roundHours1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Tenth-hour display values. The last occupied cell absorbs the rounding so the sum matches the target. */
export function distributeRoundedHours(exact: number[], target: number): number[] {
  if (exact.length === 0) return [];
  const shown = exact.map((value) => roundHours1(Math.max(0, value)));
  const drift = roundHours1(roundHours1(target) - shown.reduce((sum, value) => sum + value, 0));
  if (Math.abs(drift) < 0.05) return shown;
  let index = shown.length - 1;
  for (let cursor = shown.length - 1; cursor >= 0; cursor -= 1) {
    if ((exact[cursor] ?? 0) > 0 || (shown[cursor] ?? 0) > 0) {
      index = cursor;
      break;
    }
  }
  shown[index] = roundHours1((shown[index] ?? 0) + drift);
  return shown;
}

/** Whole-dollar display values. The last value absorbs the rounding so the sum matches the target. */
export function distributeRoundedMoney(exact: number[], target: number): number[] {
  if (exact.length === 0) return [];
  const shown = exact.map((value) => Math.round(value));
  const drift = Math.round(target) - shown.reduce((sum, value) => sum + value, 0);
  shown[shown.length - 1] = (shown[shown.length - 1] ?? 0) + drift;
  return shown;
}

/** Journeyman $/hr from the projection rates. Falls back to the first rate, then $45. */
export function journeymanRateFromClasses(rates: Pick<CalculatorLaborRate, "className" | "costRate">[]): number {
  const named = rates.find(
    (rate) => rate.className.trim().toLowerCase() === "journeyman" && rate.costRate > 0,
  );
  if (named) return named.costRate;
  const first = rates.find((rate) => rate.costRate > 0);
  return first?.costRate ?? 45;
}

/** First weeks of the plan, or extra Mondays when the try-out runs longer. */
export function scenarioWeekStarts(planWeekStarts: string[], scenarioWeeks: number): string[] {
  const weeks = Math.max(1, Math.round(scenarioWeeks));
  if (planWeekStarts.length === 0) return [];
  if (weeks <= planWeekStarts.length) return planWeekStarts.slice(0, weeks);
  const out = planWeekStarts.slice();
  const last = planWeekStarts[planWeekStarts.length - 1] ?? "";
  for (let extra = 1; out.length < weeks; extra += 1) {
    out.push(addWeeksIso(last, extra));
  }
  return out;
}

/**
 * Lay the same weekly shape onto a new week count.
 * Fewer weeks, same crew, means fewer hours. More weeks means more hours.
 */
export function resampleHours(hours: number[], targetWeeks: number): number[] {
  const source = hours.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
  const count = source.length;
  const target = Math.max(0, Math.round(targetWeeks));
  if (count === 0 || target === 0) return [];
  if (target === count) return source;
  const scale = target / count;
  const out: number[] = [];
  for (let index = 0; index < target; index += 1) {
    const start = (index * count) / target;
    const end = ((index + 1) * count) / target;
    let sum = 0;
    const first = Math.floor(start);
    const last = Math.min(count - 1, Math.ceil(end) - 1);
    for (let sourceIndex = first; sourceIndex <= last; sourceIndex += 1) {
      const low = Math.max(start, sourceIndex);
      const high = Math.min(end, sourceIndex + 1);
      if (high > low) sum += source[sourceIndex]! * (high - low);
    }
    out.push(sum * scale);
  }
  return out;
}

