import { isRainRelevant, type ExteriorWindowProject } from "./exteriorWorkWindow";
import { hourLabel, WORK_WINDOW, type ProjectWeatherRow } from "./projectWeatherDisplay";

const PACIFIC = "America/Los_Angeles";
const STALE_MS = 45 * 60 * 1000;
const RAIN_PERCENT = WORK_WINDOW.rainLikely;

export type ProjectsRainWatchJob = ExteriorWindowProject & {
  id: string;
  job_number: string;
  job_name?: string | null;
};

export type ProjectsRainWatchItem = {
  id: string;
  jobNumber: string;
  jobName: string;
  label: string;
  rainHour: number;
  chance: number;
};

type PacificClock = {
  dateKey: string;
  weekday: number;
  hour: number;
};

type RainWatchWindow = {
  dateKey: string;
  startHour: number;
  today: boolean;
  prefix: string | null;
};

function pacificClock(nowMs: number): PacificClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(nowMs));
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  const weekdayName = value("weekday");
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekdayName);
  const hour = Number(value("hour"));
  return {
    dateKey: `${value("year")}-${value("month")}-${value("day")}`,
    weekday: weekday < 0 ? 0 : weekday,
    hour: Number.isFinite(hour) ? hour : 0,
  };
}

function addDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + days, 12));
  const yyyy = next.getUTCFullYear();
  const mm = String(next.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(next.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function weekdayOf(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

function nextWorkday(dateKey: string): string {
  let next = addDateKey(dateKey, 1);
  while (weekdayOf(next) === 0 || weekdayOf(next) === 6) next = addDateKey(next, 1);
  return next;
}

export function projectsRainWatchWindow(nowMs: number): RainWatchWindow {
  const clock = pacificClock(nowMs);
  const weekdayWork = clock.weekday >= 1 && clock.weekday <= 5;
  if (weekdayWork && clock.hour < WORK_WINDOW.windowEnd) {
    return {
      dateKey: clock.dateKey,
      startHour: clock.hour < WORK_WINDOW.windowStart ? WORK_WINDOW.windowStart : clock.hour,
      today: true,
      prefix: null,
    };
  }
  const dateKey = nextWorkday(clock.dateKey);
  const tomorrow = addDateKey(clock.dateKey, 1);
  return {
    dateKey,
    startHour: WORK_WINDOW.windowStart,
    today: false,
    prefix: dateKey === tomorrow ? "Rain tomorrow" : "Rain Monday",
  };
}

export function projectsRainWatchHeading(nowMs: number): string {
  const window = projectsRainWatchWindow(nowMs);
  if (window.today) return "Rain today";
  return window.prefix ?? "Rain tomorrow";
}

function forecastFresh(fetchedAt: string, nowMs: number): boolean {
  const fetched = Date.parse(fetchedAt);
  return Number.isFinite(fetched) && nowMs - fetched <= STALE_MS;
}

function hoursForDate(daily: unknown, dateKey: string): { hour: number; precipProb: number | null }[] | null {
  if (!Array.isArray(daily)) return null;
  for (const day of daily) {
    if (!day || typeof day !== "object") continue;
    const record = day as { date?: unknown; hours?: unknown };
    if (record.date !== dateKey || !Array.isArray(record.hours)) continue;
    const hours: { hour: number; precipProb: number | null }[] = [];
    for (const item of record.hours) {
      if (!item || typeof item !== "object") continue;
      const hour = (item as { hour?: unknown }).hour;
      const precip = (item as { precip_prob?: unknown }).precip_prob;
      if (typeof hour !== "number" || !Number.isInteger(hour)) continue;
      hours.push({
        hour,
        precipProb: typeof precip === "number" && Number.isFinite(precip) ? precip : null,
      });
    }
    return hours.length ? hours : null;
  }
  return null;
}

export function buildProjectsRainWatch(
  projects: ProjectsRainWatchJob[],
  weatherByProject: ReadonlyMap<string, ProjectWeatherRow>,
  nowMs: number,
): ProjectsRainWatchItem[] {
  const window = projectsRainWatchWindow(nowMs);
  const clock = pacificClock(nowMs);
  const items: ProjectsRainWatchItem[] = [];

  for (const project of projects) {
    if (!isRainRelevant(project, window.dateKey)) continue;
    const weather = weatherByProject.get(project.id);
    if (!weather || !forecastFresh(weather.fetched_at, nowMs)) continue;
    const hours = hoursForDate(weather.daily, window.dateKey);
    if (!hours) continue;

    const windowHours = hours
      .filter((hour) => hour.hour >= window.startHour && hour.hour < WORK_WINDOW.windowEnd)
      .sort((left, right) => left.hour - right.hour);
    const firstRain = windowHours.find((hour) => (hour.precipProb ?? 0) >= RAIN_PERCENT);
    const rainingNow = window.today && weather.raining_now;
    if (!rainingNow && !firstRain) continue;

    const rainHour = rainingNow ? clock.hour : (firstRain?.hour ?? window.startHour);
    const chanceHour = rainingNow
      ? windowHours.find((hour) => hour.hour === clock.hour) ?? firstRain
      : firstRain;
    const chance = chanceHour?.precipProb ?? firstRain?.precipProb;
    if (chance == null && !rainingNow) continue;
    const shownChance = chance ?? RAIN_PERCENT;
    const time = rainingNow ? "Now" : hourLabel(firstRain?.hour ?? rainHour);
    items.push({
      id: project.id,
      jobNumber: project.job_number,
      jobName: project.job_name ?? "",
      label: rainingNow ? "Now" : `${time} · ${Math.round(shownChance)}%`,
      rainHour,
      chance: shownChance,
    });
  }

  items.sort((left, right) => left.rainHour - right.rainHour || right.chance - left.chance);
  return items;
}
