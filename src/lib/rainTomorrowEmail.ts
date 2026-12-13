import type { ProjectForm } from "../types/database.js";
import { embedLogoUrlInHtml } from "./emailImageEmbed.js";
import { isRainRelevant } from "./exteriorWorkWindow.js";
import {
  icbiPmEmail,
  icbiProjectManager,
  icbiSuperEmail,
  icbiSuperintendent,
  projectForemanContacts,
} from "./jobInfo.js";
import {
  dailyOutlook,
  hourLabel,
  hourTick,
  WORK_WINDOW,
  type DayOutlook,
  type WorkVerdict,
} from "./projectWeatherDisplay.js";
import { sendVendorEmailAsOrderEmailDirect } from "./sendOrderEmailGasDirect.js";
import type { GasEmailPost } from "./sendVendorEmailGasDirect.js";
import type { SendVendorEmailRequest } from "./sendVendorEmail.js";
import { supabase } from "./supabase.js";
import { getSupabaseAdmin, isSupabaseAdminConfigured } from "./supabaseAdmin.js";

/** Same rain line the office forecast uses for a wet day. */
export const RAIN_TOMORROW_PERCENT = 40;
/** Weather refresh runs every 15 minutes. A few hours still covers tomorrow. */
const STALE_MS = 3 * 60 * 60 * 1000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export type RainTomorrowHour = {
  hour: number;
  precipProb: number | null;
};

export type RainTomorrowAlert = {
  projectId: string;
  jobNumber: string;
  jobName: string;
  percent: number;
  windowMax: number | null;
  forecast: string;
  hi: number | null;
  lo: number | null;
  note: string;
  verdict: WorkVerdict | null;
  firstRainHour: number | null;
  qpfIn: number | null;
  hours: RainTomorrowHour[];
};

export type RainTomorrowRecipient = {
  email: string;
  name: string;
  alerts: RainTomorrowAlert[];
};

export type RainTomorrowMail = {
  recipients: RainTomorrowRecipient[];
  wetJobs: number;
  jobsWithoutCrew: number;
};

type CrewContact = { email: string; name: string };

type RainProject = {
  id: string;
  jobNumber: string;
  jobName: string;
  isExterior: boolean;
  exteriorStart: string | null;
  exteriorEnd: string | null;
  crew: CrewContact[];
};

type RainForecast = {
  fetchedAt: string;
  daily: unknown;
};

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function escHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function weekdayLabel(date: Date): string {
  return WEEKDAYS[date.getDay()] ?? "";
}

export function tomorrowDate(today: Date): Date {
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1, 12, 0, 0);
}

function addCrew(crew: CrewContact[], seen: Set<string>, email: string, name: string): void {
  const clean = email.trim();
  if (!isValidEmail(clean)) return;
  const key = clean.toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  crew.push({ email: clean, name: name.trim() });
}

function projectCrew(project: ProjectForm): CrewContact[] {
  const info = project.jobInfo;
  const crew: CrewContact[] = [];
  const seen = new Set<string>();
  addCrew(crew, seen, icbiPmEmail(info), icbiProjectManager(info));
  addCrew(crew, seen, icbiSuperEmail(info), icbiSuperintendent(info));
  for (const foreman of projectForemanContacts(info)) addCrew(crew, seen, foreman.email, foreman.name);
  return crew;
}

function toRainProject(project: ProjectForm): RainProject {
  return {
    id: project.id,
    jobNumber: project.job_number?.trim() ?? "",
    jobName: project.job_name?.trim() ?? "",
    isExterior: project.is_exterior === true,
    exteriorStart: project.exterior_start,
    exteriorEnd: project.exterior_end,
    crew: projectCrew(project),
  };
}

function tomorrowOutlook(daily: unknown, today: Date): DayOutlook | null {
  const days = dailyOutlook(daily);
  if (!days.length) return null;
  const tomorrow = tomorrowDate(today);
  const tomorrowName = weekdayLabel(tomorrow).toLowerCase();
  const todayName = weekdayLabel(today).toLowerCase();
  const labeled = days.find((day) => day.label.slice(0, 3).toLowerCase() === tomorrowName);
  const fallback =
    days[0] &&
    (days[0].todayPartial ||
      days[0].label.slice(0, 3).toLowerCase() === todayName ||
      days[0].label === "—")
      ? days[1]
      : null;
  const day = labeled ?? fallback ?? null;
  if (!day || !workWindowIsWet(day)) return null;
  return day;
}

/** The crew works 6 AM–3 PM. A wet overnight chance with a dry work window stays out. */
function workWindowIsWet(day: DayOutlook): boolean {
  if (day.hours?.length) {
    if (day.verdict === "partial" || day.verdict === "nogo") return true;
    return day.windowMax != null && day.windowMax >= RAIN_TOMORROW_PERCENT;
  }
  return day.precipProb != null && day.precipProb >= RAIN_TOMORROW_PERCENT;
}

function outlookHours(day: DayOutlook): RainTomorrowHour[] {
  if (!day.hours?.length) return [];
  return Array.from({ length: 13 }, (_, index) => {
    const hour = index + 5;
    const found = day.hours?.find((item) => item.hour === hour);
    return { hour, precipProb: found ? found.precipProb : null };
  });
}

function forecastFresh(fetchedAt: string, nowMs: number): boolean {
  const fetched = Date.parse(fetchedAt);
  return Number.isFinite(fetched) && nowMs - fetched >= 0 && nowMs - fetched <= STALE_MS;
}

export function buildRainTomorrowMail(
  projects: ProjectForm[],
  weatherByProject: Map<string, RainForecast>,
  today: Date,
  nowMs = Date.now(),
): RainTomorrowMail {
  const tomorrow = tomorrowDate(today);
  const byEmail = new Map<string, RainTomorrowRecipient>();
  let wetJobs = 0;
  let jobsWithoutCrew = 0;

  for (const project of projects.map(toRainProject)) {
    if (!isRainRelevant(
      {
        is_exterior: project.isExterior,
        exterior_start: project.exteriorStart,
        exterior_end: project.exteriorEnd,
      },
      tomorrow,
    )) {
      continue;
    }
    const weather = weatherByProject.get(project.id);
    if (!weather || !forecastFresh(weather.fetchedAt, nowMs)) continue;
    const day = tomorrowOutlook(weather.daily, today);
    if (!day || day.precipProb == null) continue;

    wetJobs += 1;
    if (!project.crew.length) {
      jobsWithoutCrew += 1;
      continue;
    }

    const alert: RainTomorrowAlert = {
      projectId: project.id,
      jobNumber: project.jobNumber,
      jobName: project.jobName,
      percent: Math.round(day.precipProb),
      windowMax: day.windowMax,
      forecast: day.shortForecast,
      hi: day.hi,
      lo: day.lo,
      note: day.note,
      verdict: day.verdict,
      firstRainHour: day.firstRainHour,
      qpfIn: day.qpfIn,
      hours: outlookHours(day),
    };

    for (const person of project.crew) {
      const key = person.email.toLowerCase();
      let group = byEmail.get(key);
      if (!group) {
        group = { email: person.email, name: person.name, alerts: [] };
        byEmail.set(key, group);
      } else if (!group.name && person.name) {
        group.name = person.name;
      }
      if (!group.alerts.some((row) => row.projectId === alert.projectId)) {
        group.alerts.push(alert);
      }
    }
  }

  const recipients = [...byEmail.values()]
    .map((group) => ({
      ...group,
      alerts: [...group.alerts].sort((a, b) =>
        a.jobNumber.localeCompare(b.jobNumber, undefined, { numeric: true }) ||
        a.jobName.localeCompare(b.jobName),
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));

  return { recipients, wetJobs, jobsWithoutCrew };
}

const VERDICT_LABEL: Record<WorkVerdict, string> = {
  go: "Go",
  partial: "Partial",
  nogo: "No-go",
};

const VERDICT_STYLE: Record<WorkVerdict, string> = {
  go: "background:#e5f8ee;color:#1e7a45;",
  partial: "background:#fff4d6;color:#8a5b00;",
  nogo: "background:#ffe4e4;color:#9b2c2c;",
};

function tempPair(hi: number | null, lo: number | null): string {
  if (hi == null && lo == null) return "";
  const high = hi == null ? "—" : `${Math.round(hi)}°`;
  const low = lo == null ? "—" : `${Math.round(lo)}°`;
  return `${high} / ${low}`;
}

function barColor(hour: number, probability: number | null): string {
  const inside = hour >= WORK_WINDOW.windowStart && hour < WORK_WINDOW.windowEnd;
  if (!inside) return "#c5cad3";
  if (probability == null) return "#e6eaf0";
  if (probability >= WORK_WINDOW.rainLikely) return "#ff6b6b";
  if (probability >= WORK_WINDOW.goMax) return "#f0b429";
  return "#5fd38d";
}

function rainTiming(alert: RainTomorrowAlert): string {
  if (!alert.verdict) return "Timing not available";
  if (alert.firstRainHour == null) return "None above 40%";
  return `First 40%+ at ${hourLabel(alert.firstRainHour)}`;
}

function hourStrip(hours: RainTomorrowHour[]): string {
  if (!hours.length) return "";
  const cell = "padding:0 1px;text-align:center;font-size:10px;font-weight:700;color:#5c6578;";
  const percents = hours
    .map((hour) => `<td style="${cell}">${hour.precipProb == null ? "—" : Math.round(hour.precipProb)}</td>`)
    .join("");
  const bars = hours
    .map((hour) => {
      const height = hour.precipProb == null ? 0 : Math.max(4, Math.round((Math.min(100, hour.precipProb) / 100) * 36));
      return `<td valign="bottom" style="height:40px;padding:0 1px;"><div style="height:${height}px;background:${barColor(hour.hour, hour.precipProb)};border-radius:3px;font-size:0;line-height:0;">&nbsp;</div></td>`;
    })
    .join("");
  const labels = hours
    .map((hour) => `<td style="${cell}">${hourTick(hour.hour)}</td>`)
    .join("");
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:8px 0 10px;">
    <tr>${percents}</tr>
    <tr>${bars}</tr>
    <tr>${labels}</tr>
  </table>`;
}

function jobBlock(alert: RainTomorrowAlert, dayLabel: string): string {
  const job = `${alert.jobNumber} ${alert.jobName}`.trim() || "Project";
  const title = alert.forecast || "Rain tomorrow";
  const temps = tempPair(alert.hi, alert.lo);
  const shown = alert.windowMax == null ? alert.percent : Math.round(alert.windowMax);
  const verdict = alert.verdict
    ? `<span style="${VERDICT_STYLE[alert.verdict]}padding:2px 7px;border-radius:8px;font-size:11px;font-weight:700;">${VERDICT_LABEL[alert.verdict]}</span>`
    : "";
  const rain = alert.qpfIn == null ? "n/a" : alert.qpfIn.toFixed(2);
  const fact = (label: string, value: string) =>
    `<td width="33%" style="vertical-align:top;padding:8px 6px 0 0;"><div style="font-size:10px;letter-spacing:0.04em;text-transform:uppercase;color:#667085;">${label}</div><div style="margin-top:2px;font-size:13px;color:#222222;">${escHtml(value)}</div></td>`;
  return `<div style="margin:0 0 14px;padding:14px;background:#ffffff;border:1px solid #e6eaf0;border-radius:8px;">
    <p style="margin:0 0 8px;font-size:13px;color:#667085;">${escHtml(job)}</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
      <tr>
        <td style="font-size:15px;font-weight:700;color:#222222;">${escHtml(dayLabel)} · ${escHtml(title)}</td>
        <td align="right" style="font-size:13px;color:#333333;white-space:nowrap;">${temps ? `${escHtml(temps)}&nbsp;&nbsp;` : ""}${shown}%&nbsp;&nbsp;${verdict}</td>
      </tr>
    </table>
    <p style="margin:8px 0 0;font-size:13px;color:#555555;">${escHtml(alert.note)}</p>
    ${hourStrip(alert.hours)}
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #e6eaf0;">
      <tr>
        ${fact("Rain timing", rainTiming(alert))}
        ${fact("Expected rain", rain)}
        ${fact("Decide by", "3 PM day before")}
      </tr>
    </table>
  </div>`;
}

export function buildRainTomorrowHtml(
  recipientName: string,
  alerts: RainTomorrowAlert[],
  companyName: string,
  tomorrow: Date,
): string {
  const greeting = escHtml(recipientName.trim() || "there");
  const company = escHtml(companyName.trim() || "JobFlow");
  const when = escHtml(
    tomorrow.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
  );
  const count = alerts.length;
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f6f8;padding:20px 0;">
      <tr><td align="center">
        <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="background:#ffffff;border-radius:8px;overflow:hidden;">
          <tr><td style="padding:20px 24px;background:#16325c;">
            <p style="margin:0;font-size:12px;color:#d6e6ff;">${company} · Rain tomorrow</p>
            <h1 style="margin:6px 0 0;font-size:22px;color:#ffffff;">Rain timing tomorrow</h1>
            <p style="margin:8px 0 0;font-size:13px;color:#d6e6ff;">${when}</p>
          </td></tr>
          <tr><td style="padding:18px 24px 8px;">
            <p style="margin:0;font-size:14px;color:#333;">Hi ${greeting},</p>
            <p style="margin:10px 0 0;font-size:14px;color:#555;">
              ${count === 1 ? "Tomorrow's rain timing for this exterior job is below." : `Tomorrow's rain timing for these ${count} exterior jobs is below.`}
              Each note says whether to send the crew or hold them.
            </p>
          </td></tr>
          <tr><td style="padding:8px 24px 16px;">
            ${alerts.map((alert) => jobBlock(alert, weekdayLabel(tomorrow))).join("")}
          </td></tr>
          <tr><td style="padding:14px 24px;background:#16325c;">
            <p style="margin:0;font-size:11px;color:#d6e6ff;">Sent to the superintendent, project manager, and foreman assigned on each exterior job.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body></html>`;
}

function plainText(name: string, alerts: RainTomorrowAlert[]): string {
  const count = alerts.length;
  const lines = [
    `Hi ${name.trim() || "there"},`,
    "",
    count === 1
      ? "Tomorrow's rain timing for this exterior job is below. The note says whether to send the crew or hold them."
      : "Tomorrow's rain timing for these exterior jobs is below. Each note says whether to send the crew or hold them.",
    "",
  ];
  for (const alert of alerts) {
    const job = `${alert.jobNumber} ${alert.jobName}`.trim() || "Project";
    const forecast = alert.forecast ? ` (${alert.forecast})` : "";
    const rain = alert.qpfIn == null ? "n/a" : `${alert.qpfIn.toFixed(2)} in`;
    const shown = alert.windowMax == null ? alert.percent : Math.round(alert.windowMax);
    lines.push(`${job}: ${shown}%${forecast}`);
    lines.push(alert.note);
    lines.push(`${rainTiming(alert)}. Expected rain ${rain}.`);
    lines.push("");
  }
  return lines.join("\n");
}

async function doneProjectIds(): Promise<Set<string>> {
  if (isSupabaseAdminConfigured()) {
    const { data, error } = await getSupabaseAdmin()
      .from("manpower_project_status" as never)
      .select("project_id")
      .eq("is_done", true as never);
    if (error) throw new Error(error.message);
    return new Set(((data ?? []) as { project_id: string }[]).map((row) => row.project_id));
  }
  const { data, error } = await supabase.rpc("list_done_project_ids" as never);
  if (error) throw new Error(error.message);
  const raw = data as unknown;
  const ids = Array.isArray(raw) ? raw.map((id) => String(id)) : [];
  return new Set(ids);
}

async function loadForecasts(projectIds: string[]): Promise<Map<string, RainForecast>> {
  const map = new Map<string, RainForecast>();
  if (!projectIds.length) return map;
  const client = isSupabaseAdminConfigured() ? getSupabaseAdmin() : supabase;
  const { data, error } = await client.from("job_weather").select("project_id, fetched_at, daily");
  if (error) throw new Error(error.message);
  const wanted = new Set(projectIds);
  for (const row of data ?? []) {
    if (!wanted.has(row.project_id)) continue;
    map.set(row.project_id, { fetchedAt: row.fetched_at, daily: row.daily });
  }
  return map;
}

export async function sendRainTomorrowEmail(options: {
  projects: ProjectForm[];
  companyName: string;
  fromName: string;
  gasUrl: string;
  logoUrl?: string;
  gasPost?: GasEmailPost;
  today?: Date;
  now?: Date;
}): Promise<{ sent: boolean; jobCount: number; people: number; jobsWithoutCrew: number }> {
  const today = options.today ?? new Date();
  const now = options.now ?? new Date();
  const done = await doneProjectIds();
  const open = options.projects.filter((project) => !done.has(project.id));
  const weather = await loadForecasts(open.map((project) => project.id));
  const mail = buildRainTomorrowMail(open, weather, today, now.getTime());
  if (!mail.recipients.length) {
    return { sent: false, jobCount: 0, people: 0, jobsWithoutCrew: mail.jobsWithoutCrew };
  }

  const tomorrow = tomorrowDate(today);
  const posted = new Set<string>();
  for (const group of mail.recipients) {
    const html = await embedLogoUrlInHtml(
      buildRainTomorrowHtml(group.name, group.alerts, options.companyName, tomorrow),
      options.logoUrl ?? "",
    );
    const count = group.alerts.length;
    const payload: SendVendorEmailRequest = {
      to: [group.email],
      cc: [],
      subject: `Rain tomorrow on ${count} exterior job${count === 1 ? "" : "s"}`,
      html,
      text: plainText(group.name, group.alerts),
      from_name: options.fromName,
    };
    if (options.gasPost) await options.gasPost(options.gasUrl, payload);
    else await sendVendorEmailAsOrderEmailDirect(options.gasUrl, payload);
    for (const alert of group.alerts) posted.add(alert.projectId);
  }

  return {
    sent: true,
    jobCount: posted.size,
    people: mail.recipients.length,
    jobsWithoutCrew: mail.jobsWithoutCrew,
  };
}
