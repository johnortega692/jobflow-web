export type TrackerEmailCronSlot = "daily" | "weekly" | "monday" | "notes" | "rain";

/** JS `Date.getUTCDay()` — Sunday = 0 … Saturday = 6. */
export const WEEKDAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const DEFAULT_DIGEST_WEEKDAY = 5;
export const DEFAULT_SITE_READY_WEEKDAY = 1;
/** Local hour (0–23) in `timezone`. Default 7:00 AM Pacific. */
export const DEFAULT_SEND_HOUR = 7;
/** Local hour for the Sunday exterior rain mail. 2:00 PM Pacific. */
export const DEFAULT_RAIN_SEND_HOUR = 14;
/** Sunday. The previous schedule was every weekday at 4:00 PM. */
export const DEFAULT_RAIN_SEND_WEEKDAY = 0;
const LEGACY_RAIN_SEND_HOUR = 16;

export type TrackerEmailSchedule = {
  /** Master switch for Vercel cron sends for this account. */
  enabled: boolean;
  /** Used for follow-up "due today" date bucketing when cron runs. */
  timezone: string;
  /** Local hour (0–23) in `timezone` to send automatic emails. */
  send_hour: number;
  daily: {
    enabled: boolean;
    paint_followup: boolean;
    wallcovering_followup: boolean;
    installs: boolean;
    /** Per-job email to ICBI PM 4 days before Billing Due day. */
    billing_due: boolean;
  };
  weekly: {
    enabled: boolean;
    /** Combined paint + wallcovering submittal digest (Friday-style). */
    combined_digest: boolean;
    wallcovering_digest: boolean;
    /** Site-ready gates + Needs attention — Monday cron slot. */
    startup_site_ready: boolean;
    /** Weekday (0–6, local timezone) to send combined digest. */
    digest_weekday: number;
    /** When true, the combined digest sends every day, including Saturday and Sunday. The saved day is kept for when this is turned off. */
    digest_every_weekday: boolean;
    /** Weekday (0–6, local timezone) to send wallcovering-only digest. */
    wallcovering_digest_weekday: number;
    /** Weekday (0–6, local timezone) to send site-ready + Needs attention. */
    site_ready_weekday: number;
    /** When true, site-ready sends every day, including Saturday and Sunday. The saved day is kept for when this is turned off. */
    site_ready_every_weekday: boolean;
  };
  /** Weekday-morning follow-ups digest. Weekends are skipped. */
  notes_digest: {
    enabled: boolean;
    /** Local hour (0–23) in `timezone`. */
    send_hour: number;
  };
  /** Sunday afternoon mail for tomorrow's rain on exterior jobs. */
  rain_watch: {
    enabled: boolean;
    /** Local hour (0–23) in `timezone`. */
    send_hour: number;
    /** Weekday (0–6, local timezone). Sunday is 0. */
    send_weekday: number;
  };
};

export const DEFAULT_TRACKER_EMAIL_SCHEDULE: TrackerEmailSchedule = {
  enabled: false,
  timezone: "America/Los_Angeles",
  send_hour: DEFAULT_SEND_HOUR,
  daily: {
    enabled: false,
    paint_followup: true,
    wallcovering_followup: true,
    installs: true,
    billing_due: true,
  },
  weekly: {
    enabled: false,
    combined_digest: true,
    wallcovering_digest: false,
    startup_site_ready: true,
    digest_weekday: DEFAULT_DIGEST_WEEKDAY,
    digest_every_weekday: false,
    wallcovering_digest_weekday: DEFAULT_DIGEST_WEEKDAY,
    site_ready_weekday: DEFAULT_SITE_READY_WEEKDAY,
    site_ready_every_weekday: false,
  },
  notes_digest: {
    enabled: true,
    send_hour: DEFAULT_SEND_HOUR,
  },
  rain_watch: {
    enabled: true,
    send_hour: DEFAULT_RAIN_SEND_HOUR,
    send_weekday: DEFAULT_RAIN_SEND_WEEKDAY,
  },
};

export function normalizeWeekday(raw: unknown, fallback: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw) : NaN;
  if (!Number.isInteger(n) || n < 0 || n > 6) return fallback;
  return n;
}

export function weekdayLabel(weekday: number): string {
  return WEEKDAY_LABELS[normalizeWeekday(weekday, DEFAULT_DIGEST_WEEKDAY)] ?? "Friday";
}

export function isWeekendWeekday(weekday: number): boolean {
  return weekday === 0 || weekday === 6;
}

/**
 * Configured send days that fall on Saturday or Sunday roll to Monday.
 * Daily jobs skip the weekend entirely and pick up again Monday.
 */
export function effectiveScheduleWeekday(weekday: number | undefined, fallback = DEFAULT_DIGEST_WEEKDAY): number {
  const day = normalizeWeekday(weekday, fallback);
  return isWeekendWeekday(day) ? 1 : day;
}

/** If `date` is Sat/Sun, move it to the following Monday. Otherwise keep the same calendar day. */
export function nextWeekdaySendDate(date: Date): Date {
  const out = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = out.getDay();
  if (day === 6) out.setDate(out.getDate() + 2);
  else if (day === 0) out.setDate(out.getDate() + 1);
  return out;
}

export function normalizeHour(raw: unknown, fallback = DEFAULT_SEND_HOUR): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() ? Number(raw) : NaN;
  if (!Number.isInteger(n) || n < 0 || n > 23) return fallback;
  return n;
}

export function formatSendHourLabel(hour: number): string {
  const h = normalizeHour(hour);
  if (h === 0) return "12:00 AM";
  if (h === 12) return "12:00 PM";
  if (h < 12) return `${h}:00 AM`;
  return `${h - 12}:00 PM`;
}

const WEEKDAY_SHORT: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

/** Weekday (Sun=0) and hour (0–23) in the schedule timezone. */
export function zonedWeekdayAndHour(now: Date, timeZone: string): { weekday: number; hour: number } {
  const tz = timeZone.trim() || DEFAULT_TRACKER_EMAIL_SCHEDULE.timezone;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      hour: "numeric",
      hourCycle: "h23",
    }).formatToParts(now);
    const wd = parts.find((part) => part.type === "weekday")?.value ?? "Sun";
    const hourRaw = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
    return {
      weekday: WEEKDAY_SHORT[wd] ?? 0,
      hour: hourRaw === 24 ? 0 : hourRaw,
    };
  } catch {
    return { weekday: now.getUTCDay(), hour: now.getUTCHours() };
  }
}

/** Calendar date (noon local) for `now` in the schedule timezone — used for “due today”. */
export function zonedCalendarDate(now: Date, timeZone?: string): Date {
  const tz = timeZone?.trim() || DEFAULT_TRACKER_EMAIL_SCHEDULE.timezone;
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const year = Number(parts.find((part) => part.type === "year")?.value);
    const month = Number(parts.find((part) => part.type === "month")?.value);
    const day = Number(parts.find((part) => part.type === "day")?.value);
    if (!year || !month || !day) return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    return new Date(year, month - 1, day, 12, 0, 0);
  } catch {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  }
}

export function normalizeTrackerEmailSchedule(raw: unknown): TrackerEmailSchedule {
  const base = {
    ...DEFAULT_TRACKER_EMAIL_SCHEDULE,
    daily: { ...DEFAULT_TRACKER_EMAIL_SCHEDULE.daily },
    weekly: { ...DEFAULT_TRACKER_EMAIL_SCHEDULE.weekly },
    notes_digest: { ...DEFAULT_TRACKER_EMAIL_SCHEDULE.notes_digest },
    rain_watch: { ...DEFAULT_TRACKER_EMAIL_SCHEDULE.rain_watch },
  };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const o = raw as Record<string, unknown>;

  if (typeof o.enabled === "boolean") base.enabled = o.enabled;
  if (typeof o.timezone === "string" && o.timezone.trim()) base.timezone = o.timezone.trim();
  base.send_hour = normalizeHour(o.send_hour, DEFAULT_SEND_HOUR);

  let legacyWeeklyBillingDue: boolean | undefined;

  if (o.daily && typeof o.daily === "object" && !Array.isArray(o.daily)) {
    const d = o.daily as Record<string, unknown>;
    if (typeof d.enabled === "boolean") base.daily.enabled = d.enabled;
    if (typeof d.paint_followup === "boolean") base.daily.paint_followup = d.paint_followup;
    if (typeof d.wallcovering_followup === "boolean") {
      base.daily.wallcovering_followup = d.wallcovering_followup;
    }
    if (typeof d.installs === "boolean") base.daily.installs = d.installs;
    if (typeof d.billing_due === "boolean") base.daily.billing_due = d.billing_due;
  }

  if (o.weekly && typeof o.weekly === "object" && !Array.isArray(o.weekly)) {
    const w = o.weekly as Record<string, unknown>;
    if (typeof w.enabled === "boolean") base.weekly.enabled = w.enabled;
    if (typeof w.combined_digest === "boolean") base.weekly.combined_digest = w.combined_digest;
    if (typeof w.wallcovering_digest === "boolean") {
      base.weekly.wallcovering_digest = w.wallcovering_digest;
    }
    if (typeof w.startup_site_ready === "boolean") {
      base.weekly.startup_site_ready = w.startup_site_ready;
    }
    if (typeof w.billing_due === "boolean") legacyWeeklyBillingDue = w.billing_due;
    base.weekly.digest_weekday = normalizeWeekday(w.digest_weekday, DEFAULT_DIGEST_WEEKDAY);
    if (typeof w.digest_every_weekday === "boolean") {
      base.weekly.digest_every_weekday = w.digest_every_weekday;
    }
    base.weekly.wallcovering_digest_weekday = normalizeWeekday(
      w.wallcovering_digest_weekday,
      base.weekly.digest_weekday,
    );
    base.weekly.site_ready_weekday = normalizeWeekday(w.site_ready_weekday, DEFAULT_SITE_READY_WEEKDAY);
    if (typeof w.site_ready_every_weekday === "boolean") {
      base.weekly.site_ready_every_weekday = w.site_ready_every_weekday;
    }
  }

  base.notes_digest.send_hour = base.send_hour;
  if (o.notes_digest && typeof o.notes_digest === "object" && !Array.isArray(o.notes_digest)) {
    const notes = o.notes_digest as Record<string, unknown>;
    if (typeof notes.enabled === "boolean") base.notes_digest.enabled = notes.enabled;
    base.notes_digest.send_hour = normalizeHour(notes.send_hour, base.send_hour);
  }

  if (o.rain_watch && typeof o.rain_watch === "object" && !Array.isArray(o.rain_watch)) {
    const rain = o.rain_watch as Record<string, unknown>;
    if (typeof rain.enabled === "boolean") base.rain_watch.enabled = rain.enabled;
    const storedHour = normalizeHour(rain.send_hour, DEFAULT_RAIN_SEND_HOUR);
    const hasWeekday = rain.send_weekday !== undefined && rain.send_weekday !== null && `${rain.send_weekday}`.trim() !== "";
    base.rain_watch.send_weekday = normalizeWeekday(rain.send_weekday, DEFAULT_RAIN_SEND_WEEKDAY);
    base.rain_watch.send_hour =
      !hasWeekday && storedHour === LEGACY_RAIN_SEND_HOUR ? DEFAULT_RAIN_SEND_HOUR : storedHour;
  }

  // Migrate prior weekly month-list flag onto daily 4-day reminder.
  if (legacyWeeklyBillingDue !== undefined) {
    const d = o.daily && typeof o.daily === "object" && !Array.isArray(o.daily)
      ? (o.daily as Record<string, unknown>)
      : null;
    if (!d || typeof d.billing_due !== "boolean") {
      base.daily.billing_due = legacyWeeklyBillingDue;
    }
  }

  return base;
}

export function trackerCronUtcHint(
  kind: "daily" | "digest" | "site_ready",
  weekday?: number,
  sendHour = DEFAULT_SEND_HOUR,
  timezone = DEFAULT_TRACKER_EMAIL_SCHEDULE.timezone,
): string {
  const when = `${formatSendHourLabel(sendHour)} ${timezone.replace(/_/g, " ")}`;
  if (kind === "daily") return `Sends weekdays (Mon–Fri) at ${when}.`;
  const fallback = kind === "site_ready" ? DEFAULT_SITE_READY_WEEKDAY : DEFAULT_DIGEST_WEEKDAY;
  const day = effectiveScheduleWeekday(weekday, fallback);
  const note = isWeekendWeekday(normalizeWeekday(weekday, fallback)) ? " (weekend → Monday)" : "";
  return `Sends ${weekdayLabel(day)}${note} at ${when}.`;
}

/** Default copy when settings have not loaded a custom send hour yet. */
export const TRACKER_CRON_UTC_SCHEDULE = {
  daily: trackerCronUtcHint("daily"),
  weekly: trackerCronUtcHint("digest", DEFAULT_DIGEST_WEEKDAY),
  monday: trackerCronUtcHint("site_ready", DEFAULT_SITE_READY_WEEKDAY),
} as const;

const CRON_SLOTS: TrackerEmailCronSlot[] = ["daily", "weekly", "monday", "notes", "rain"];

function isCronSlot(value: string | undefined): value is TrackerEmailCronSlot {
  return Boolean(value && (CRON_SLOTS as string[]).includes(value));
}

/** Slots for a local weekday, ignoring the clock. Weekends have no daily or notes mail. */
export function trackerSlotsForWeekday(
  weekday: number,
  weekdays?: {
    digestWeekday?: number;
    digestEveryWeekday?: boolean;
    wallcoveringDigestWeekday?: number;
    siteReadyWeekday?: number;
    siteReadyEveryWeekday?: boolean;
    notesDigestEnabled?: boolean;
  },
): TrackerEmailCronSlot[] {
  const notesEnabled = weekdays?.notesDigestEnabled !== false;
  const slots: TrackerEmailCronSlot[] = [];
  const weekend = isWeekendWeekday(weekday);
  if (!weekend) slots.push("daily");
  const digest = effectiveScheduleWeekday(weekdays?.digestWeekday, DEFAULT_DIGEST_WEEKDAY);
  const wcDigest = effectiveScheduleWeekday(weekdays?.wallcoveringDigestWeekday, digest);
  const siteReady = effectiveScheduleWeekday(weekdays?.siteReadyWeekday, DEFAULT_SITE_READY_WEEKDAY);
  if (weekday === siteReady || weekdays?.siteReadyEveryWeekday) slots.push("monday");
  if (weekday === digest || weekday === wcDigest || weekdays?.digestEveryWeekday) {
    slots.push("weekly");
  }
  if (notesEnabled && !weekend) slots.push("notes");
  return slots;
}

/** Which digest/follow-up slots should run for this local calendar day. Empty when not send hour. */
export function trackerCronSlotsDueOnUtcDate(
  now: Date,
  weekdays?: {
    digestWeekday?: number;
    digestEveryWeekday?: boolean;
    wallcoveringDigestWeekday?: number;
    siteReadyWeekday?: number;
    siteReadyEveryWeekday?: boolean;
    timezone?: string;
    sendHour?: number;
    /** Follow-ups digest. Omitted means on, at `sendHour`, weekdays only. */
    notesDigestEnabled?: boolean;
    notesDigestHour?: number;
    /** Sunday exterior rain mail. Omitted means on at 2pm Pacific. */
    rainWatchEnabled?: boolean;
    rainWatchHour?: number;
    rainWatchWeekday?: number;
  },
): TrackerEmailCronSlot[] {
  const timezone = weekdays?.timezone?.trim() || DEFAULT_TRACKER_EMAIL_SCHEDULE.timezone;
  const sendHour = normalizeHour(weekdays?.sendHour, DEFAULT_SEND_HOUR);
  const notesHour = normalizeHour(weekdays?.notesDigestHour, sendHour);
  const notesEnabled = weekdays?.notesDigestEnabled !== false;
  const rainHour = normalizeHour(weekdays?.rainWatchHour, DEFAULT_RAIN_SEND_HOUR);
  const rainWeekday = normalizeWeekday(weekdays?.rainWatchWeekday, DEFAULT_RAIN_SEND_WEEKDAY);
  const rainEnabled = weekdays?.rainWatchEnabled !== false;
  const { weekday, hour } = zonedWeekdayAndHour(now, timezone);
  const notesDue = notesEnabled && !isWeekendWeekday(weekday) && hour === notesHour;
  const rainDue = rainEnabled && weekday === rainWeekday && hour === rainHour;
  if (hour !== sendHour) {
    const extra: TrackerEmailCronSlot[] = [];
    if (notesDue) extra.push("notes");
    if (rainDue) extra.push("rain");
    return extra;
  }
  const slots = trackerSlotsForWeekday(weekday, weekdays);
  const due = notesDue ? slots : slots.filter((slot) => slot !== "notes");
  if (rainDue) due.push("rain");
  return due;
}

/**
 * Map a Vercel `x-vercel-cron-schedule` expression to a slot.
 * Day-of-week 1 = Monday site-ready, 5 = Friday weekly digest, * = daily.
 */
export function trackerCronSlotFromExpression(expr: string | undefined): TrackerEmailCronSlot | null {
  if (!expr?.trim()) return null;
  const parts = expr.trim().split(/\s+/);
  if (parts.length < 5) return null;
  const hour = parts[1] ?? "";
  const dow = parts[4];
  if (dow === "0" && /^(21|22)(,22|,21)?$/.test(hour)) return "rain";
  if (dow === "5") return "weekly";
  if (dow === "1") return "monday";
  return "daily";
}

function cronExpressionHasSpecificWeekday(expr: string | undefined): boolean {
  const parts = expr?.trim().split(/\s+/) ?? [];
  return parts.length >= 5 && parts[4] !== "*";
}

/**
 * Resolve which tracker cron slots to run.
 * Manual `?slot=` wins; otherwise a weekday-specific Vercel schedule header;
 * otherwise every slot due on this UTC date (single daily cron).
 */
export function resolveTrackerCronSlots(input: {
  querySlot?: string;
  cronScheduleHeader?: string;
  now?: Date;
  digestWeekday?: number;
  digestEveryWeekday?: boolean;
  wallcoveringDigestWeekday?: number;
  siteReadyWeekday?: number;
  siteReadyEveryWeekday?: boolean;
  timezone?: string;
  sendHour?: number;
  notesDigestEnabled?: boolean;
  notesDigestHour?: number;
  rainWatchEnabled?: boolean;
  rainWatchHour?: number;
  rainWatchWeekday?: number;
}): TrackerEmailCronSlot[] {
  const query = input.querySlot?.trim();
  if (isCronSlot(query)) return [query];

  if (cronExpressionHasSpecificWeekday(input.cronScheduleHeader)) {
    const fromHeader = trackerCronSlotFromExpression(input.cronScheduleHeader);
    if (fromHeader) return [fromHeader];
  }

  return trackerCronSlotsDueOnUtcDate(input.now ?? new Date(), {
    digestWeekday: input.digestWeekday,
    digestEveryWeekday: input.digestEveryWeekday,
    wallcoveringDigestWeekday: input.wallcoveringDigestWeekday,
    siteReadyWeekday: input.siteReadyWeekday,
    siteReadyEveryWeekday: input.siteReadyEveryWeekday,
    timezone: input.timezone,
    sendHour: input.sendHour,
    notesDigestEnabled: input.notesDigestEnabled,
    notesDigestHour: input.notesDigestHour,
    rainWatchEnabled: input.rainWatchEnabled,
    rainWatchHour: input.rainWatchHour,
    rainWatchWeekday: input.rainWatchWeekday,
  });
}
