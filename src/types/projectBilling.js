/**
 * Project manpower plan — stored in projects.data.billing (hours only).
 * Rows are Budget Maker Hours-PDF cost codes (per contract), not fixed coats.
 */
import { normalizeRentalLines, normalizeRentalOverrides, } from "../lib/rentalEquipment";
import { normalizeTransmittalContract } from "../lib/jobInfo";
import { defaultCalculatorLaborRates, normalizeCalculatorLaborRates, } from "../lib/manpowerCalculator";
/** @deprecated Legacy coat rows; kept for migration detection only. */
export const MANPOWER_PHASE_DEFS = [
    { id: "prime", name: "Prime / 1st coat" },
    { id: "final", name: "Final coat" },
    { id: "punch", name: "Touch-up / punch" },
];
export const BILLING_DATA_KEY = "billing";
export const HOURS_PER_MAN_WEEK = 40;
export const MANPOWER_PHASE_PALETTE = [
    { bg: "rgba(37, 99, 235, 0.18)", border: "#2563eb", text: "#93c5fd" },
    { bg: "rgba(22, 163, 74, 0.18)", border: "#16a34a", text: "#86efac" },
    { bg: "rgba(202, 138, 4, 0.2)", border: "#ca8a04", text: "#fde047" },
    { bg: "rgba(147, 51, 234, 0.18)", border: "#9333ea", text: "#d8b4fe" },
    { bg: "rgba(219, 39, 119, 0.18)", border: "#db2777", text: "#f9a8d4" },
    { bg: "rgba(234, 88, 12, 0.18)", border: "#ea580c", text: "#fdba74" },
    { bg: "rgba(8, 145, 178, 0.18)", border: "#0891b2", text: "#67e8f9" },
    { bg: "rgba(101, 163, 13, 0.18)", border: "#65a30d", text: "#bef264" },
];
/** @deprecated Prefer phaseColorAtIndex — coat palette kept for old CSS vars. */
export const PHASE_COLORS = {
    prime: { bg: "rgba(167, 139, 250, 0.22)", border: "#a78bfa", text: "#c4b5fd" },
    final: { bg: "rgba(79, 140, 255, 0.2)", border: "#4f8cff", text: "#9ec0ff" },
    punch: { bg: "rgba(45, 212, 191, 0.18)", border: "#2dd4bf", text: "#5eead4" },
};
export function phaseColorAtIndex(index) {
    return MANPOWER_PHASE_PALETTE[index % MANPOWER_PHASE_PALETTE.length];
}
export function isLegacyCoatPhaseId(id) {
    return id === "prime" || id === "final" || id === "punch";
}
export function manpowerPhaseId(contract, costCode) {
    const code = costCode.trim();
    return `${contract}:${code}`;
}
export function defaultManpowerPhases() {
    return [];
}
export function defaultProjectBilling() {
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
function normalizeMoneyMap(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return {};
    const out = {};
    for (const [key, value] of Object.entries(raw)) {
        const k = key.trim();
        if (!k)
            continue;
        const amount = num(value);
        if (amount > 0)
            out[k] = amount;
    }
    return out;
}
function num(value, fallback = 0) {
    const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
    if (!Number.isFinite(n))
        return fallback;
    return Math.max(0, n);
}
function str(value, fallback = "") {
    return typeof value === "string" ? value : fallback;
}
function contractFromPhaseId(id, rawContract) {
    if (typeof rawContract === "string" && rawContract.trim()) {
        return normalizeTransmittalContract(rawContract);
    }
    const prefix = id.split(":")[0] ?? "";
    if (prefix === "wallcovering" || prefix === "frp" || prefix === "track" || prefix === "paint") {
        return prefix;
    }
    return "paint";
}
function normalizeManpowerPhase(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const id = str(o.id).trim();
    if (!id)
        return null;
    if (isLegacyCoatPhaseId(id)) {
        const def = MANPOWER_PHASE_DEFS.find((d) => d.id === id);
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
    const costCode = str(o.costCode).trim() ||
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
export function normalizeManpowerPhases(raw) {
    if (!Array.isArray(raw))
        return [];
    const out = [];
    const seen = new Set();
    for (const item of raw) {
        const phase = normalizeManpowerPhase(item);
        if (!phase || seen.has(phase.id))
            continue;
        seen.add(phase.id);
        out.push(phase);
    }
    return out;
}
function normalizeDayHours(raw) {
    if (!Array.isArray(raw) || raw.length !== 7)
        return undefined;
    const days = raw.map((v) => num(v));
    if (days.every((h) => h <= 0))
        return undefined;
    return days;
}
function normalizeManpowerCell(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const phaseId = str(o.phaseId).trim();
    if (!phaseId)
        return null;
    const weekStartIso = str(o.weekStartIso).trim();
    if (!weekStartIso)
        return null;
    const dayHours = normalizeDayHours(o.dayHours);
    const hoursFromDays = dayHours ? dayHours.reduce((sum, h) => sum + h, 0) : 0;
    const hours = dayHours && hoursFromDays > 0
        ? hoursFromDays
        : o.hours !== undefined
            ? num(o.hours)
            : num(o.crewCount) * HOURS_PER_MAN_WEEK;
    if (hours <= 0)
        return null;
    const cell = { phaseId, weekStartIso, hours };
    if (dayHours)
        cell.dayHours = dayHours;
    return cell;
}
export function normalizeManpowerCells(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw.map(normalizeManpowerCell).filter((r) => Boolean(r));
}
function normalizeManpowerPeriodActual(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const phaseId = str(o.phaseId).trim();
    if (!phaseId)
        return null;
    const periodKey = str(o.periodKey).trim();
    if (!periodKey)
        return null;
    const actualHours = num(o.actualHours);
    if (actualHours <= 0)
        return null;
    return { phaseId, periodKey, actualHours };
}
function normalizeManpowerPeriodActuals(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw.map(normalizeManpowerPeriodActual).filter((r) => Boolean(r));
}
function normalizeGcSchedule(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return undefined;
    const o = raw;
    const items = Array.isArray(o.items)
        ? o.items.map(normalizeGcScheduleItem).filter((item) => Boolean(item))
        : [];
    if (!items.length && !str(o.fileName).trim())
        return undefined;
    return {
        fileName: str(o.fileName).trim(),
        importedAt: str(o.importedAt).trim(),
        items,
    };
}
function normalizeGcScheduleItem(raw) {
    if (!raw || typeof raw !== "object")
        return null;
    const o = raw;
    const name = str(o.name).replace(/\s+/g, " ").trim();
    const id = str(o.id).trim();
    if (!name || !id)
        return null;
    const trade = str(o.trade) === "wallcovering" ? "wallcovering" : "paint";
    const statusRaw = str(o.status);
    const status = statusRaw === "projection" || statusRaw === "upcoming" ? statusRaw : "open";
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
function normalizeHolidays(raw) {
    if (!Array.isArray(raw))
        return [];
    const seen = new Set();
    const out = [];
    for (const item of raw) {
        const iso = typeof item === "string" ? item.trim() : "";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || seen.has(iso))
            continue;
        seen.add(iso);
        out.push(iso);
    }
    return out.sort();
}
export function normalizeProjectBilling(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return defaultProjectBilling();
    }
    const o = raw;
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
        rentalEquipmentCells: normalizeRentalOverrides(o.rentalEquipmentCells, new Set(rentalEquipment.map((item) => item.id))),
    };
}
export function monthBilledMapKey(contract, monthKey) {
    return `${contract}:${monthKey}`;
}
export function getMonthMaterialCost(billing, monthKey) {
    return num(billing.monthMaterial[monthKey]);
}
export function withMonthMaterialCost(billing, monthKey, materialCost) {
    const next = { ...billing.monthMaterial };
    const amount = num(materialCost);
    if (amount <= 0)
        delete next[monthKey];
    else
        next[monthKey] = amount;
    return { ...billing, monthMaterial: next };
}
export function getMonthBilledAmount(billing, contract, monthKey) {
    return num(billing.monthBilled[monthBilledMapKey(contract, monthKey)]);
}
export function withMonthBilledAmount(billing, contract, monthKey, billedAmount) {
    const key = monthBilledMapKey(contract, monthKey);
    const next = { ...billing.monthBilled };
    const amount = num(billedAmount);
    if (amount <= 0)
        delete next[key];
    else
        next[key] = amount;
    return { ...billing, monthBilled: next };
}
export function withCalculatorLaborRates(billing, rates) {
    const cleaned = normalizeCalculatorLaborRates(rates);
    return {
        ...billing,
        calculatorLaborRates: cleaned.length ? cleaned : defaultCalculatorLaborRates(),
    };
}
export function parseProjectBilling(projectData) {
    const blob = projectData && typeof projectData === "object" && !Array.isArray(projectData)
        ? projectData
        : {};
    return normalizeProjectBilling(blob[BILLING_DATA_KEY]);
}
export function plannedHoursForPhase(phaseId, cells) {
    return cells.filter((c) => c.phaseId === phaseId).reduce((sum, c) => sum + c.hours, 0);
}
export function phaseActualHours(phase, periodActuals) {
    const fromPeriods = periodActuals
        .filter((a) => a.phaseId === phase.id)
        .reduce((sum, a) => sum + a.actualHours, 0);
    if (periodActuals.some((a) => a.phaseId === phase.id))
        return fromPeriods;
    return phase.actualHours;
}
export function totalPlannedHours(billing) {
    return billing.manpowerCells.reduce((sum, c) => sum + c.hours, 0);
}
export function totalActualHours(billing) {
    return billing.manpowerPhases.reduce((sum, p) => sum + phaseActualHours(p, billing.manpowerPeriodActuals), 0);
}
export function phaseDisplayLabel(phase) {
    if (phase.costCode && phase.name && phase.name !== phase.costCode) {
        return `${phase.costCode} · ${phase.name}`;
    }
    return phase.name || phase.costCode || phase.id;
}
