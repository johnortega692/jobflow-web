/**
 * Project manpower plan — stored in projects.data.billing (hours only).
 * Rows are Budget Maker Hours-PDF cost codes (per contract), not fixed coats.
 */

import {
  normalizeRentalLines,
  normalizeRentalOverrides,
  type RentalLine,
  type RentalStatus,
  type RentalWeekOverride,
} from "../lib/rentalEquipment";
import type { TransmittalContract } from "../lib/jobInfo";
import { normalizeTransmittalContract } from "../lib/jobInfo";
import {
  defaultCalculatorLaborRates,
  normalizeCalculatorLaborRates,
  type CalculatorLaborRate,
} from "../lib/manpowerCalculator";

/** @deprecated Legacy coat rows; kept for migration detection only. */
export const MANPOWER_PHASE_DEFS = [
  { id: "prime", name: "Prime / 1st coat" },
  { id: "final", name: "Final coat" },
  { id: "punch", name: "Touch-up / punch" },
] as const;

export type LegacyManpowerPhaseId = (typeof MANPOWER_PHASE_DEFS)[number]["id"];

/** Phase / row id — typically `{contract}:{costCode}` e.g. `paint:901`. */
export type ManpowerPhaseId = string;

export type ManpowerPhase = {
  id: ManpowerPhaseId;
  name: string;
  costCode: string;
  contract: TransmittalContract;
  budgetHours: number;
  actualHours: number;
  /** Hidden on the Labor Projection week grid. Hours stay on the contract. */
  hidden?: boolean;
};

export type ManpowerCell = {
  phaseId: ManpowerPhaseId;
  weekStartIso: string;
  /** Planned labor hours for this phase during this week (sum of dayHours when set). */
  hours: number;
  /**
   * Optional Mon–Sun daily hours for this week.
   * When present, `hours` should equal the sum of the seven values.
   */
  dayHours?: number[];
};

export type ManpowerPeriodActual = {
  phaseId: ManpowerPhaseId;
  /** YYYY-MM for monthly actuals, YYYY-MM-DD (Monday) for weekly. */
  periodKey: string;
  actualHours: number;
};

export type { RentalStatus };
export type RentalEquipment = RentalLine;
export type RentalEquipmentCell = RentalWeekOverride;

/** Hours + monthly calculator fields persisted per project in projects.data.billing. */
export type ProjectBillingData = {
  version: 1;
  manpowerPhases: ManpowerPhase[];
  manpowerCells: ManpowerCell[];
  manpowerPeriodActuals: ManpowerPeriodActual[];
  /** Number of week columns seeded from project start (default 8); add-week increments. */
  manpowerWeekCount: number;
  /** Cost calculator labor class rates. */
  calculatorLaborRates: CalculatorLaborRate[];
  /** monthKey (YYYY-MM) → material cost entered for that month. */
  monthMaterial: Record<string, number>;
  /** `${contract}:${monthKey}` → fixed amount billed to GC. */
  monthBilled: Record<string, number>;
  /** Imported GC schedule rows, including any sent to Upcoming. */
  gcSchedule?: GcScheduleSaved;
  /** ISO dates (YYYY-MM-DD) blocked out of the labor plan. */
  holidays: string[];
  /** ISO dates lost to weather. They block crew the same way a holiday does. */
  rainDays: string[];
  /** ISO dates held for a delay. They block crew the same way a holiday does. */
  delayDays: string[];
  /** Custom rental equipment counted on the same weeks as labor. */
  rentalEquipment: RentalEquipment[];
  rentalEquipmentCells: RentalEquipmentCell[];
};

export type GcScheduleStatus = "projection" | "upcoming" | "open";

export type GcScheduleSavedItem = {
  id: string;
  activityId: string;
  name: string;
  /** Header above the block. Empty when the activity has only a block. */
  group: string;
  /** Closest schedule block, such as "B20-2" or "CROWN LIFT-UP DOORS". */
  block: string;
  trade: "paint" | "wallcovering";
  startIso: string;
  finishIso: string;
  hours: number;
  phaseId: string;
  /** projection = hours on the grid; upcoming = sent to Upcoming; open = saved, not applied. */
  status: GcScheduleStatus;
  upcomingDateIso: string;
  upcomingTitle: string;
  /** When set, Saturday and Sunday inside the activity dates are planned. */
  includeWeekends: boolean;
};

export type GcScheduleSaved = {
  fileName: string;
  importedAt: string;
  items: GcScheduleSavedItem[];
};

export const BILLING_DATA_KEY = "billing" as const;

export const HOURS_PER_MAN_WEEK = 40;

export type ManpowerPhaseColor = { bg: string; border: string; text: string };

export const MANPOWER_PHASE_PALETTE: ManpowerPhaseColor[] = [
  { bg: "var(--phase-1-bg)", border: "var(--phase-1)", text: "var(--phase-1-text)" },
  { bg: "var(--phase-2-bg)", border: "var(--phase-2)", text: "var(--phase-2-text)" },
  { bg: "var(--phase-3-bg)", border: "var(--phase-3)", text: "var(--phase-3-text)" },
  { bg: "var(--phase-4-bg)", border: "var(--phase-4)", text: "var(--phase-4-text)" },
  { bg: "var(--phase-5-bg)", border: "var(--phase-5)", text: "var(--phase-5-text)" },
  { bg: "var(--phase-6-bg)", border: "var(--phase-6)", text: "var(--phase-6-text)" },
  { bg: "var(--phase-7-bg)", border: "var(--phase-7)", text: "var(--phase-7-text)" },
  { bg: "var(--phase-8-bg)", border: "var(--phase-8)", text: "var(--phase-8-text)" },
];

/** @deprecated Prefer phaseColorAtIndex — coat palette kept for old CSS vars. */
export const PHASE_COLORS: Record<LegacyManpowerPhaseId, ManpowerPhaseColor> = {
  prime: { bg: "var(--phase-prime-bg)", border: "var(--phase-prime)", text: "var(--phase-prime-text)" },
  final: { bg: "var(--phase-final-bg)", border: "var(--phase-final)", text: "var(--phase-final-text)" },
  punch: { bg: "var(--phase-punch-bg)", border: "var(--phase-punch)", text: "var(--phase-punch-text)" },
};

export function phaseColorAtIndex(index: number): ManpowerPhaseColor {
  return MANPOWER_PHASE_PALETTE[index % MANPOWER_PHASE_PALETTE.length]!;
}

export function isLegacyCoatPhaseId(id: string): boolean {
  return id === "prime" || id === "final" || id === "punch";
}

export function manpowerPhaseId(contract: TransmittalContract, costCode: string): string {
  const code = costCode.trim();
  return `${contract}:${code}`;
}

export function defaultManpowerPhases(): ManpowerPhase[] {
  return [];
}

export function defaultProjectBilling(): ProjectBillingData {
  return {
    version: 1,
    manpowerPhases: defaultManpowerPhases(),
    manpowerCells: [],
    manpowerPeriodActuals: [],
    manpowerWeekCount: 8,
    calculatorLaborRates: defaultCalculatorLaborRates(),
    monthMaterial: {},
    monthBilled: {},
    holidays: [],
    rainDays: [],
    delayDays: [],
    rentalEquipment: [],
    rentalEquipmentCells: [],
  };
}

function normalizeMoneyMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const k = key.trim();
    if (!k) continue;
    const amount = num(value);
    if (amount > 0) out[k] = amount;
  }
  return out;
}

function num(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, n);
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function contractFromPhaseId(id: string, rawContract: unknown): TransmittalContract {
  if (typeof rawContract === "string" && rawContract.trim()) {
    return normalizeTransmittalContract(rawContract);
  }
  const prefix = id.split(":")[0] ?? "";
  if (prefix === "wallcovering" || prefix === "frp" || prefix === "track" || prefix === "paint") {
    return prefix;
  }
  return "paint";
}

function normalizeManpowerPhase(raw: unknown): ManpowerPhase | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const id = str(o.id).trim();
  if (!id) return null;

  if (isLegacyCoatPhaseId(id)) {
    const def = MANPOWER_PHASE_DEFS.find((d) => d.id === id)!;
    return {
      id,
      name: def.name,
      costCode: "",
      contract: "paint",
      budgetHours: num(o.budgetHours),
      actualHours: num(o.actualHours),
      ...(o.hidden === true ? { hidden: true } : {}),
    };
  }

  const costCode =
    str(o.costCode).trim() ||
    (id.includes(":") ? id.slice(id.indexOf(":") + 1) : id);
  const name = str(o.name).trim() || (costCode ? `${costCode}` : id);
  return {
    id,
    name,
    costCode,
    contract: contractFromPhaseId(id, o.contract),
    budgetHours: num(o.budgetHours),
    actualHours: num(o.actualHours),
    ...(o.hidden === true ? { hidden: true } : {}),
  };
}

export function normalizeManpowerPhases(raw: unknown): ManpowerPhase[] {
  if (!Array.isArray(raw)) return [];
  const out: ManpowerPhase[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const phase = normalizeManpowerPhase(item);
    if (!phase || seen.has(phase.id)) continue;
    seen.add(phase.id);
    out.push(phase);
  }
  return out;
}

function normalizeDayHours(raw: unknown): number[] | undefined {
  if (!Array.isArray(raw) || raw.length !== 7) return undefined;
  const days = raw.map((v) => num(v));
  if (days.every((h) => h <= 0)) return undefined;
  return days;
}

function normalizeManpowerCell(raw: unknown): ManpowerCell | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const phaseId = str(o.phaseId).trim();
  if (!phaseId) return null;
  const weekStartIso = str(o.weekStartIso).trim();
  if (!weekStartIso) return null;
  const dayHours = normalizeDayHours(o.dayHours);
  const hoursFromDays = dayHours ? dayHours.reduce((sum, h) => sum + h, 0) : 0;
  const hours =
    dayHours && hoursFromDays > 0
      ? hoursFromDays
      : o.hours !== undefined
        ? num(o.hours)
        : num(o.crewCount) * HOURS_PER_MAN_WEEK;
  if (hours <= 0) return null;
  const cell: ManpowerCell = { phaseId, weekStartIso, hours };
  if (dayHours) cell.dayHours = dayHours;
  return cell;
}

export function normalizeManpowerCells(raw: unknown): ManpowerCell[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeManpowerCell).filter((r): r is ManpowerCell => Boolean(r));
}

function normalizeManpowerPeriodActual(raw: unknown): ManpowerPeriodActual | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const phaseId = str(o.phaseId).trim();
  if (!phaseId) return null;
  const periodKey = str(o.periodKey).trim();
  if (!periodKey) return null;
  const actualHours = num(o.actualHours);
  if (actualHours <= 0) return null;
  return { phaseId, periodKey, actualHours };
}

function normalizeManpowerPeriodActuals(raw: unknown): ManpowerPeriodActual[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeManpowerPeriodActual).filter((r): r is ManpowerPeriodActual => Boolean(r));
}

function normalizeGcSchedule(raw: unknown): GcScheduleSaved | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const o = raw as Record<string, unknown>;
  const items = Array.isArray(o.items)
    ? o.items.map(normalizeGcScheduleItem).filter((item): item is GcScheduleSavedItem => Boolean(item))
    : [];
  if (!items.length && !str(o.fileName).trim()) return undefined;
  return {
    fileName: str(o.fileName).trim(),
    importedAt: str(o.importedAt).trim(),
    items,
  };
}

function normalizeGcScheduleItem(raw: unknown): GcScheduleSavedItem | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const name = str(o.name).replace(/\s+/g, " ").trim();
  const id = str(o.id).trim();
  if (!name || !id) return null;
  const trade = str(o.trade) === "wallcovering" ? "wallcovering" : "paint";
  const statusRaw = str(o.status);
  const status: GcScheduleStatus =
    statusRaw === "projection" || statusRaw === "upcoming" ? statusRaw : "open";
  return {
    id,
    activityId: str(o.activityId).trim(),
    name: name.slice(0, 180),
    group: str(o.group).trim().slice(0, 120),
    block: str(o.block).trim().slice(0, 120),
    trade,
    startIso: str(o.startIso).trim(),
    finishIso: str(o.finishIso).trim(),
    hours: num(o.hours),
    phaseId: str(o.phaseId).trim(),
    status,
    upcomingDateIso: str(o.upcomingDateIso).trim(),
    upcomingTitle: str(o.upcomingTitle).trim().slice(0, 120),
    includeWeekends: o.includeWeekends === true,
  };
}

function normalizeHolidays(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const iso = typeof item === "string" ? item.trim() : "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || seen.has(iso)) continue;
    seen.add(iso);
    out.push(iso);
  }
  return out.sort();
}

export function normalizeProjectBilling(raw: unknown): ProjectBillingData {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return defaultProjectBilling();
  }
  const o = raw as Record<string, unknown>;
  const rates = normalizeCalculatorLaborRates(o.calculatorLaborRates);
  const rentalEquipment = normalizeRentalLines(o.rentalEquipment);
  return {
    version: 1,
    manpowerPhases: normalizeManpowerPhases(o.manpowerPhases),
    manpowerCells: normalizeManpowerCells(o.manpowerCells),
    manpowerPeriodActuals: normalizeManpowerPeriodActuals(o.manpowerPeriodActuals),
    manpowerWeekCount: Math.max(1, Math.round(num(o.manpowerWeekCount, 8)) || 8),
    calculatorLaborRates: rates.length ? rates : defaultCalculatorLaborRates(),
    monthMaterial: normalizeMoneyMap(o.monthMaterial),
    monthBilled: normalizeMoneyMap(o.monthBilled),
    gcSchedule: normalizeGcSchedule(o.gcSchedule),
    holidays: normalizeHolidays(o.holidays),
    rainDays: normalizeHolidays(o.rainDays),
    delayDays: normalizeHolidays(o.delayDays),
    rentalEquipment,
    rentalEquipmentCells: normalizeRentalOverrides(
      o.rentalEquipmentCells,
      new Set(rentalEquipment.map((item) => item.id)),
    ),
  };
}

export function monthBilledMapKey(contract: string, monthKey: string): string {
  return `${contract}:${monthKey}`;
}

export function getMonthMaterialCost(billing: ProjectBillingData, monthKey: string): number {
  return num(billing.monthMaterial[monthKey]);
}

export function withMonthMaterialCost(
  billing: ProjectBillingData,
  monthKey: string,
  materialCost: number,
): ProjectBillingData {
  const next = { ...billing.monthMaterial };
  const amount = num(materialCost);
  if (amount <= 0) delete next[monthKey];
  else next[monthKey] = amount;
  return { ...billing, monthMaterial: next };
}

export function getMonthBilledAmount(
  billing: ProjectBillingData,
  contract: string,
  monthKey: string,
): number {
  return num(billing.monthBilled[monthBilledMapKey(contract, monthKey)]);
}

export function withMonthBilledAmount(
  billing: ProjectBillingData,
  contract: string,
  monthKey: string,
  billedAmount: number,
): ProjectBillingData {
  const key = monthBilledMapKey(contract, monthKey);
  const next = { ...billing.monthBilled };
  const amount = num(billedAmount);
  if (amount <= 0) delete next[key];
  else next[key] = amount;
  return { ...billing, monthBilled: next };
}

export function withCalculatorLaborRates(
  billing: ProjectBillingData,
  rates: CalculatorLaborRate[],
): ProjectBillingData {
  const cleaned = normalizeCalculatorLaborRates(rates);
  return {
    ...billing,
    calculatorLaborRates: cleaned.length ? cleaned : defaultCalculatorLaborRates(),
  };
}

export function parseProjectBilling(projectData: unknown): ProjectBillingData {
  const blob =
    projectData && typeof projectData === "object" && !Array.isArray(projectData)
      ? (projectData as Record<string, unknown>)
      : {};
  return normalizeProjectBilling(blob[BILLING_DATA_KEY]);
}

export function plannedHoursForPhase(phaseId: ManpowerPhaseId, cells: ManpowerCell[]): number {
  return cells.filter((c) => c.phaseId === phaseId).reduce((sum, c) => sum + c.hours, 0);
}

export function phaseActualHours(phase: ManpowerPhase, periodActuals: ManpowerPeriodActual[]): number {
  const fromPeriods = periodActuals
    .filter((a) => a.phaseId === phase.id)
    .reduce((sum, a) => sum + a.actualHours, 0);
  if (periodActuals.some((a) => a.phaseId === phase.id)) return fromPeriods;
  return phase.actualHours;
}

export function totalPlannedHours(billing: ProjectBillingData): number {
  return billing.manpowerCells.reduce((sum, c) => sum + c.hours, 0);
}

export function totalActualHours(billing: ProjectBillingData): number {
  return billing.manpowerPhases.reduce(
    (sum, p) => sum + phaseActualHours(p, billing.manpowerPeriodActuals),
    0,
  );
}

export function phaseDisplayLabel(phase: ManpowerPhase): string {
  if (phase.costCode && phase.name && phase.name !== phase.costCode) {
    return `${phase.costCode} · ${phase.name}`;
  }
  return phase.name || phase.costCode || phase.id;
}
