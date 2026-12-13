import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { addWeeksIso, hoursToManWeeks, todayMondayIso, weekColumnLabel, weekDayIsos } from "../../lib/manpowerCalendar";
import { formatMoney0, formatPct0 } from "../../lib/manpowerCalculator";
import { formatHoursCompact, formatManWeeksCompact } from "../../lib/manpowerHours";
import { buildManpowerPeriods } from "../../lib/manpowerPeriods";
import {
  crewSpanWhatIf,
  type CrewSpan,
  distributeRoundedMoney,
  journeymanRateFromClasses,
  planCrewDays,
  roundHours1,
  typicalPlanCrew,
} from "../../lib/laborWhatIf";
import type { CalculatorLaborRate } from "../../lib/manpowerCalculator";
import { defaultProjectBilling, phaseColorAtIndex, type ManpowerPhase, type ProjectBillingData } from "../../types/projectBilling";
import { ManpowerWeekDetailModal } from "./ManpowerWeekDetailModal";
import { WeeklyHoursPrintDialog } from "./WeeklyHoursPrintDialog";
import type { WeeklyPrintLayout, WeeklyPrintMeasure } from "../../lib/weeklyHoursPrint";

export type WhatIfPhase = {
  id: string;
  name: string;
  costCode: string;
  budgetHours: number;
  colorIndex: number;
};

export type WhatIfCell = {
  phaseId: string;
  weekStartIso: string;
  hours: number;
  dayHours?: number[];
};

type Props = {
  phases: WhatIfPhase[];
  cells: WhatIfCell[];
  weekStarts: string[];
  rates: CalculatorLaborRate[];
  /** Budget Maker labor dollars. Shown on the Money card and left out of the comparison. */
  laborBudget?: number;
  holidays?: string[];
  rainDays?: string[];
  delayDays?: string[];
  onClose: () => void;
  onPrintWeekly?: (
    measure: WeeklyPrintMeasure,
    layout: WeeklyPrintLayout,
    hideEquipmentPricing: boolean,
    source: {
      weekStarts: string[];
      cells: WhatIfCell[];
      holidays: string[];
      rainDays: string[];
      delayDays: string[];
    },
  ) => Promise<void>;
};

function cloneCells(source: WhatIfCell[]): WhatIfCell[] {
  return source.map((cell) => ({ ...cell, dayHours: cell.dayHours?.slice() }));
}

function scaleCell(cell: WhatIfCell, scale: number): WhatIfCell {
  if (!(scale > 0) || scale === 1) return { ...cell, dayHours: cell.dayHours?.slice() };
  return {
    ...cell,
    hours: cell.hours > 0 ? cell.hours * scale : 0,
    dayHours: cell.dayHours?.map((hours) => (hours > 0 ? hours * scale : 0)),
  };
}

function unscaleCell(cell: WhatIfCell, scale: number): WhatIfCell {
  const divisor = scale > 0 ? scale : 1;
  return {
    phaseId: cell.phaseId,
    weekStartIso: cell.weekStartIso,
    hours: cell.hours > 0 ? cell.hours / divisor : 0,
    ...(cell.dayHours ? { dayHours: cell.dayHours.map((hours) => (hours > 0 ? hours / divisor : 0)) } : {}),
  };
}

function scaleCellByDays(cell: WhatIfCell, scales: number[]): WhatIfCell {
  if (!cell.dayHours || cell.dayHours.length !== 7) return scaleCell(cell, scales[0] ?? 1);
  const dayHours = cell.dayHours.map((hours, index) => {
    const scale = scales[index] ?? 1;
    return hours > 0 ? hours * (scale > 0 ? scale : 1) : 0;
  });
  const hours = dayHours.reduce((sum, value) => sum + (value > 0 ? value : 0), 0);
  return { ...cell, hours, dayHours };
}

function unscaleCellByDays(cell: WhatIfCell, scales: number[]): WhatIfCell {
  if (!cell.dayHours || cell.dayHours.length !== 7) return unscaleCell(cell, scales[0] ?? 1);
  const dayHours = cell.dayHours.map((hours, index) => {
    const scale = scales[index] ?? 1;
    const divisor = scale > 0 ? scale : 1;
    return hours > 0 ? hours / divisor : 0;
  });
  const hours = dayHours.reduce((sum, value) => sum + (value > 0 ? value : 0), 0);
  return { phaseId: cell.phaseId, weekStartIso: cell.weekStartIso, hours, dayHours };
}

function withWeeks(columns: string[], needed: string[]): string[] {
  const next = columns.slice();
  for (const week of needed) {
    if (!next.includes(week)) next.push(week);
  }
  next.sort();
  return next;
}

function weekBlockMarks(week: string, holidays: string[], rainDays: string[], delayDays: string[]): string[] {
  const isos = weekDayIsos(week);
  return [
    isos.some((iso) => holidays.includes(iso)) ? "Hol" : "",
    isos.some((iso) => rainDays.includes(iso)) ? "Rain" : "",
    isos.some((iso) => delayDays.includes(iso)) ? "Delay" : "",
  ].filter(Boolean);
}

function toManpowerPhase(phase: WhatIfPhase): ManpowerPhase {
  return {
    id: phase.id,
    name: phase.name,
    costCode: phase.costCode,
    contract: "paint",
    budgetHours: phase.budgetHours,
    actualHours: 0,
  };
}

function countValue(raw: string): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function formatHours(hours: number): string {
  if (hours <= 0) return "—";
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1);
}

function formatCount(hours: number): string {
  const rounded = roundHours1(Math.abs(hours));
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatDays(days: number): string {
  const rounded = roundHours1(Math.abs(days));
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatManWeeks(hours: number): string {
  if (hours <= 0) return "—";
  const manWeeks = hoursToManWeeks(hours);
  return Number.isInteger(manWeeks) ? String(manWeeks) : manWeeks.toFixed(1);
}

export function LaborWhatIfDialog({
  phases,
  cells,
  weekStarts,
  rates,
  laborBudget = 0,
  holidays: holidaySource = [],
  rainDays: rainSource = [],
  delayDays: delaySource = [],
  onClose,
  onPrintWeekly,
}: Props) {
  const journeymanRate = journeymanRateFromClasses(rates);
  const planJourneymen = useMemo(() => typicalPlanCrew(cells, weekStarts), [cells, weekStarts]);
  const [journeymen, setJourneymen] = useState(planJourneymen);
  const [apprentices, setApprentices] = useState(0);
  const [apprenticeRate, setApprenticeRate] = useState(String(Math.round(journeymanRate * 0.6)));
  const [daysText, setDaysText] = useState<string | null>(null);
  const [spanMode, setSpanMode] = useState<CrewSpan>("job");
  const [spanText, setSpanText] = useState<string | null>(null);
  const [onlyApprentices, setOnlyApprentices] = useState(false);
  const [offWeeks, setOffWeeks] = useState<string[]>([]);
  const [offDays, setOffDays] = useState<string[]>([]);
  const [view, setView] = useState<"weekly" | "monthly">("weekly");
  const [baseCells, setBaseCells] = useState(() => cloneCells(cells.filter((cell) => weekStarts.includes(cell.weekStartIso))));
  const [weeks, setWeeks] = useState(() => weekStarts.slice());
  const [holidays, setHolidays] = useState(() => holidaySource.slice());
  const [rainDays, setRainDays] = useState(() => rainSource.slice());
  const [delayDays, setDelayDays] = useState(() => delaySource.slice());
  const [detailWeek, setDetailWeek] = useState<string | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [printBusy, setPrintBusy] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const [weekMenu, setWeekMenu] = useState<{ week: string; top: number; left: number } | null>(null);
  const [place, setPlace] = useState({ x: 0, y: 0 });
  const dragOrigin = useRef<{ pointerX: number; pointerY: number; x: number; y: number } | null>(null);
  const chipDrag = useRef<{
    phaseId: string;
    anchorWeek: string;
    currentWeek: string;
    startX: number;
    startY: number;
    moved: boolean;
    pointerId: number;
  } | null>(null);

  const planRows = useMemo(() => {
    return phases.map((phase) => ({
      phase,
      hours: weeks.map(
        (week) => baseCells.find((cell) => cell.phaseId === phase.id && cell.weekStartIso === week)?.hours ?? 0,
      ),
    }));
  }, [baseCells, phases, weeks]);
  const planHours = planRows.reduce(
    (sum, row) => sum + row.hours.reduce((hours, value) => hours + (value > 0 ? value : 0), 0),
    0,
  );
  const planDays = planCrewDays(planHours, planJourneymen);
  const planWeekTotals = weeks.map((_, index) =>
    planRows.reduce((sum, row) => sum + (row.hours[index] ?? 0), 0),
  );
  const plannedWeekCount = planWeekTotals.filter((hours) => hours > 0).length;
  const spanAmount =
    spanMode === "job"
      ? daysText === null
        ? planDays
        : countValue(daysText)
      : spanMode === "weeks"
        ? spanText === null
          ? plannedWeekCount
          : countValue(spanText)
        : spanText === null
          ? planDays
          : countValue(spanText);
  const apprenticesOnly = spanMode !== "job" && onlyApprentices;
  const result = crewSpanWhatIf({
    weekHours: planWeekTotals,
    planRate: journeymanRate,
    journeymen,
    apprentices,
    apprenticeRate: countValue(apprenticeRate),
    planJourneymen,
    span: spanMode,
    amount: spanAmount,
    apprenticesOnly,
    weekOn:
      spanMode === "weeks"
        ? weeks.map((week, index) => (planWeekTotals[index] ?? 0) > 0 && !offWeeks.includes(week))
        : undefined,
    dayHours: spanMode === "days" ? weeks.map((week) => dayHoursForWeek(week)) : undefined,
    dayOn:
      spanMode === "days"
        ? weeks.map((week) => {
            const hours = dayHoursForWeek(week);
            const isos = weekDayIsos(week);
            return hours.map((value, index) => value > 0 && !offDays.includes(isos[index] ?? ""));
          })
        : undefined,
  });
  const weekScales = result ? result.weeks.map((week) => week.scale) : planWeekTotals.map(() => 1);
  const weekLabor = result
    ? distributeRoundedMoney(
        result.weeks.map((week) => week.cost),
        result.cost,
      )
    : planWeekTotals.map(() => 0);
  const cardCost = result && planHours > 0 ? weekLabor.reduce((sum, value) => sum + value, 0) : result ? Math.round(result.cost) : 0;
  const cardPlanCost = result ? Math.round(result.planCost) : 0;
  const cardSavings = cardPlanCost - cardCost;
  const cardHours = result ? roundHours1(result.hours) : 0;
  const hourDelta = roundHours1(cardHours - roundHours1(planHours));
  const breakEvenGap = result ? roundHours1(result.planDays - result.breakEvenDays) : 0;

  const months = useMemo(() => {
    return buildManpowerPeriods("month", weeks).map((period) => {
      const hours = period.weekStartIsos.reduce((sum, week) => {
        const index = weeks.indexOf(week);
        return sum + (index >= 0 ? planWeekTotals[index] ?? 0 : 0);
      }, 0);
      return { ...period, hours };
    });
  }, [planWeekTotals, weeks]);

  const currentWeek = todayMondayIso();
  const monthCount = months.length;
  const weekTotals = result ? result.weeks.map((week) => week.hours) : planWeekTotals;
  const shownCells = baseCells.map((cell) => {
    if (spanMode === "days") return scaleCellByDays(cell, dayScalesForWeek(cell.weekStartIso));
    const index = weeks.indexOf(cell.weekStartIso);
    const scale = index >= 0 ? (weekScales[index] ?? 1) : 1;
    return scaleCell(cell, scale > 0 ? scale : 1);
  });

  async function printScenario(measure: WeeklyPrintMeasure, layout: WeeklyPrintLayout, hideEquipmentPricing: boolean) {
    if (!onPrintWeekly) return;
    setPrintBusy(true);
    setPrintError(null);
    try {
      await onPrintWeekly(measure, layout, hideEquipmentPricing, {
        weekStarts: weeks,
        cells: shownCells,
        holidays,
        rainDays,
        delayDays,
      });
    } catch (error) {
      setPrintError(error instanceof Error ? error.message : "Could not save the weekly hours.");
    } finally {
      setPrintBusy(false);
    }
  }

  useEffect(() => {
    if (!weekMenu) return;
    function onPointer(event: MouseEvent) {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-week-menu]")) return;
      setWeekMenu(null);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setWeekMenu(null);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [weekMenu]);

  function onDragPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, select, textarea")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOrigin.current = { pointerX: event.clientX, pointerY: event.clientY, x: place.x, y: place.y };
  }

  function onDragPointerMove(event: ReactPointerEvent<HTMLElement>) {
    const origin = dragOrigin.current;
    if (!origin) return;
    setPlace({
      x: origin.x + event.clientX - origin.pointerX,
      y: origin.y + event.clientY - origin.pointerY,
    });
  }

  function onDragPointerUp() {
    dragOrigin.current = null;
  }

  function pushWeek(fromWeek: string) {
    const nextCells = baseCells.map((cell) => {
      if (cell.weekStartIso < fromWeek) return cell;
      return { ...cell, weekStartIso: addWeeksIso(cell.weekStartIso, 1), dayHours: cell.dayHours?.slice() };
    });
    setBaseCells(nextCells);
    setWeeks((columns) => withWeeks(columns, nextCells.map((cell) => cell.weekStartIso)));
    setOffWeeks((current) => current.map((week) => (week >= fromWeek ? addWeeksIso(week, 1) : week)));
    setOffDays((current) => current.map((day) => (day >= fromWeek ? addWeeksIso(day, 1) : day)));
  }

  function clearWeek(week: string) {
    setBaseCells((current) => current.filter((cell) => cell.weekStartIso !== week));
    setOffWeeks((current) => current.filter((item) => item !== week));
    const clearedDays = new Set(weekDayIsos(week));
    setOffDays((current) => current.filter((day) => !clearedDays.has(day)));
  }

  function dayHoursForWeek(week: string): number[] {
    const weekCells = baseCells.filter((cell) => cell.weekStartIso === week);
    const hasDay = weekCells.some((cell) => cell.dayHours?.some((hours) => hours > 0));
    if (hasDay) {
      const days = [0, 0, 0, 0, 0, 0, 0];
      for (const cell of weekCells) {
        cell.dayHours?.forEach((hours, index) => {
          if (index < 7 && hours > 0) days[index] = (days[index] ?? 0) + hours;
        });
      }
      return days;
    }
    const total = weekCells.reduce((sum, cell) => sum + (cell.hours > 0 ? cell.hours : 0), 0);
    return [total, 0, 0, 0, 0, 0, 0];
  }

  function dayScalesForWeek(week: string): number[] {
    const spanHeads = (apprenticesOnly ? planJourneymen : journeymen) + apprentices;
    const crewScale = planJourneymen > 0 && spanHeads > 0 ? spanHeads / planJourneymen : 1;
    const hours = dayHoursForWeek(week);
    const isos = weekDayIsos(week);
    return hours.map((value, index) => (value > 0 && !offDays.includes(isos[index] ?? "") ? crewScale : 1));
  }

  function toggleAppliedDay(iso: string) {
    setOffDays((current) => (current.includes(iso) ? current.filter((day) => day !== iso) : [...current, iso]));
  }

  function toggleAppliedWeek(week: string) {
    setOffWeeks((current) => (current.includes(week) ? current.filter((item) => item !== week) : [...current, week]));
  }

  function moveCell(phaseId: string, fromWeek: string, toWeek: string) {
    if (fromWeek === toWeek || !weeks.includes(toWeek)) return;
    setBaseCells((current) => {
      const source = current.find((cell) => cell.phaseId === phaseId && cell.weekStartIso === fromWeek && cell.hours > 0);
      if (!source) return current;
      const destination = current.find((cell) => cell.phaseId === phaseId && cell.weekStartIso === toWeek);
      const rest = current.filter(
        (cell) => !(cell.phaseId === phaseId && (cell.weekStartIso === fromWeek || cell.weekStartIso === toWeek)),
      );
      if (!destination) {
        rest.push({ ...source, weekStartIso: toWeek, dayHours: source.dayHours?.slice() });
      } else {
        const dayHours =
          destination.dayHours && source.dayHours
            ? destination.dayHours.map((hours, index) => hours + (source.dayHours?.[index] ?? 0))
            : undefined;
        rest.push({
          phaseId,
          weekStartIso: toWeek,
          hours: destination.hours + source.hours,
          ...(dayHours ? { dayHours } : {}),
        });
      }
      return rest;
    });
  }

  function weekUnderPointer(clientX: number, clientY: number, phaseId: string): string | null {
    const hit = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-manpower-week]");
    if (!hit || hit.dataset.manpowerPhase !== phaseId) return null;
    return hit.dataset.manpowerWeek ?? null;
  }

  async function applyPlanWeek(next: ProjectBillingData): Promise<boolean> {
    if (!detailWeek) return false;
    const weekIndex = weeks.indexOf(detailWeek);
    const weekScale = weekIndex >= 0 ? (weekScales[weekIndex] ?? 1) : 1;
    const divisor = weekScale > 0 ? weekScale : 1;
    setBaseCells((current) => {
      const kept = current.filter((cell) => cell.weekStartIso !== detailWeek);
      const edited = next.manpowerCells
        .filter((cell) => cell.weekStartIso === detailWeek && cell.hours > 0)
        .map((cell) =>
          spanMode === "days" ? unscaleCellByDays(cell, dayScalesForWeek(detailWeek)) : unscaleCell(cell, divisor),
        );
      return [...kept, ...edited];
    });
    setHolidays(next.holidays);
    setRainDays(next.rainDays);
    setDelayDays(next.delayDays);
    return true;
  }

  const detailBilling = detailWeek
    ? {
        ...defaultProjectBilling(),
        manpowerPhases: (() => {
          const maxIndex = phases.reduce((max, phase) => Math.max(max, phase.colorIndex), 0);
          return Array.from({ length: maxIndex + 1 }, (_, index) => {
            const phase = phases.find((item) => item.colorIndex === index);
            return phase
              ? toManpowerPhase(phase)
              : { id: `what-if-gap-${index}`, name: "", costCode: "", contract: "paint" as const, budgetHours: 0, actualHours: 0 };
          });
        })(),
        manpowerCells: shownCells,
        holidays,
        rainDays,
        delayDays,
        calculatorLaborRates: rates,
        manpowerWeekCount: weeks.length,
      }
    : null;

  return (
    <>
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal card stack lp-what-if-board"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lp-what-if-title"
        style={{ transform: `translate(${place.x}px, ${place.y}px)` }}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="row-between wrap gap billing-week-detail-drag"
          onPointerDown={onDragPointerDown}
          onPointerMove={onDragPointerMove}
          onPointerUp={onDragPointerUp}
          onPointerCancel={onDragPointerUp}
        >
          <h2 id="lp-what-if-title" className="billing-card-title">
            What-if
          </h2>
          <div className="row-gap">
            {onPrintWeekly ? (
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => {
                  setPrintError(null);
                  setPrintOpen(true);
                }}
              >
                Print
              </button>
            ) : null}
            <button type="button" className="btn btn-ghost btn-small" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
        <p className="muted small billing-manpower-caption">
          Try a crew change against the plan ({planJourneymen} {planJourneymen === 1 ? "journeyman" : "journeymen"}, {formatCount(planHours)} hrs). The labor projection stays as it is.
        </p>

        <div className="lp-what-if-presets" role="group" aria-label="Crew presets">
          {[
            { id: "plan", label: "Plan crew", journeymen: planJourneymen, apprentices: 0 },
            { id: "add", label: "Add an apprentice", journeymen: planJourneymen, apprentices: 1 },
            { id: "swap", label: "Swap 1 JM for apprentice", journeymen: Math.max(0, planJourneymen - 1), apprentices: 1 },
          ].map((preset) => {
            const selected =
              !apprenticesOnly && journeymen === preset.journeymen && apprentices === preset.apprentices;
            return (
              <button
                key={preset.id}
                type="button"
                className={`lp-what-if-preset${selected ? " is-selected" : ""}`}
                aria-pressed={selected}
                onClick={() => {
                  setJourneymen(preset.journeymen);
                  setApprentices(preset.apprentices);
                  setOnlyApprentices(false);
                  if (preset.id === "plan") {
                    setDaysText(null);
                    setSpanText(null);
                  }
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="lp-what-if-form">
          <div className="lp-what-if-stepper">
            <span>Journeymen</span>
            <div className="lp-what-if-stepper-controls">
              <button
                type="button"
                aria-label="Fewer journeymen"
                disabled={apprenticesOnly}
                onClick={() => setJourneymen((count) => Math.max(0, count - 1))}
              >
                −
              </button>
              <span className="lp-what-if-count">{apprenticesOnly ? planJourneymen : journeymen}</span>
              <button
                type="button"
                aria-label="More journeymen"
                disabled={apprenticesOnly}
                onClick={() => setJourneymen((count) => count + 1)}
              >
                +
              </button>
            </div>
          </div>
          <div className="lp-what-if-stepper">
            <span>Apprentices</span>
            <div className="lp-what-if-stepper-controls">
              <button type="button" aria-label="Fewer apprentices" onClick={() => setApprentices((count) => Math.max(0, count - 1))}>
                −
              </button>
              <span className="lp-what-if-count">{apprentices}</span>
              <button type="button" aria-label="More apprentices" onClick={() => setApprentices((count) => count + 1)}>
                +
              </button>
            </div>
          </div>
          <label>
            Apprentice $/hr
            <input
              type="number"
              min={0}
              step={1}
              value={apprenticeRate}
              onChange={(event) => setApprenticeRate(event.target.value)}
            />
          </label>
          {spanMode === "job" ? (
          <label>
            Days the job takes
            <input
              type="number"
              min={0}
              step={0.5}
              value={
                spanMode === "job"
                  ? daysText === null
                    ? String(Math.round(planDays * 10000) / 10000)
                    : daysText
                  : spanText === null
                    ? String(Math.round(planDays * 10000) / 10000)
                    : spanText
              }
              onChange={(event) => {
                if (spanMode === "job") setDaysText(event.target.value);
                else setSpanText(event.target.value);
              }}
            />
          </label>
          ) : null}
          <div className="lp-what-if-span">
            <span>Apply this crew for</span>
            <div role="group" aria-label="How long this crew works">
              {(
                [
                  ["job", "Whole job"],
                  ["weeks", "Weeks"],
                  ["days", "Days"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`lp-what-if-preset${spanMode === id ? " is-selected" : ""}`}
                  aria-pressed={spanMode === id}
                  onClick={() => {
                    setSpanMode(id);
                    setSpanText(null);
                    if (id === "weeks") setView("weekly");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            {spanMode !== "job" ? (
              <button
                type="button"
                className={`lp-what-if-preset${onlyApprentices ? " is-selected" : ""}`}
                aria-pressed={onlyApprentices}
                onClick={() => setOnlyApprentices((on) => !on)}
              >
                Only apprentices
              </button>
            ) : null}
            <span className="muted small">
              {spanMode === "weeks"
                ? onlyApprentices
                  ? "Turn a week on above its date. On weeks keep the plan journeymen and add the apprentices."
                  : "Turn a week on above its date. On weeks use this crew. Off weeks stay on the plan."
                : spanMode === "days"
                  ? onlyApprentices
                    ? "Open Plan week and turn a day on above its date. On days keep the plan journeymen and add the apprentices."
                    : "Open Plan week and turn a day on above its date. On days use this crew. Off days stay on the plan."
                  : "Journeymen and apprentices work every week of the job."}
            </span>
          </div>
        </div>

        {result ? (
          <div className="billing-calc-stat-strip lp-what-if-stats">
            <div className={`billing-calc-stat-tile${cardSavings > 0 ? " lp-what-if-money--save" : cardSavings < 0 ? " lp-what-if-money--more" : ""}`}>
              <span className="billing-calc-stat-label">Money</span>
              <strong className="billing-calc-stat-value">
                {cardSavings > 0
                  ? `Saves ${formatMoney0(cardSavings)}`
                  : cardSavings < 0
                    ? `Costs ${formatMoney0(Math.abs(cardSavings))} more`
                    : "Break even"}
              </strong>
              <span className="billing-calc-stat-sub muted">
                {formatMoney0(cardCost)} vs plan {formatMoney0(cardPlanCost)}
              </span>
              <span className="billing-calc-stat-sub muted">Labor budget {formatMoney0(laborBudget)}</span>
            </div>
            <div className="billing-calc-stat-tile">
              <span className="billing-calc-stat-label">Hours</span>
              <strong className="billing-calc-stat-value">{formatCount(cardHours)} hrs</strong>
              <span className="billing-calc-stat-sub muted">
                {Math.abs(hourDelta) < 0.05
                  ? "Same as planned"
                  : `${hourDelta > 0 ? "+" : "−"}${formatCount(hourDelta)} vs ${formatCount(planHours)} planned`}
              </span>
            </div>
            <div className="billing-calc-stat-tile">
              <span className="billing-calc-stat-label">Break even at</span>
              <strong className="billing-calc-stat-value">{formatDays(result.breakEvenDays)} days</strong>
              <span className="billing-calc-stat-sub muted">
                {Math.abs(breakEvenGap) < 0.05
                  ? "Same as the plan"
                  : breakEvenGap > 0
                    ? `${formatDays(breakEvenGap)} days sooner than plan`
                    : `${formatDays(breakEvenGap)} days longer than plan`}
              </span>
            </div>
          </div>
        ) : (
          <p className="muted small billing-manpower-empty">Add at least one person</p>
        )}

        {result ? (
          <>
            <div className="lp-subtabs" role="tablist" aria-label="What-if view">
              <button
                type="button"
                role="tab"
                aria-selected={view === "weekly"}
                className={view === "weekly" ? "active" : ""}
                onClick={() => setView("weekly")}
              >
                Weekly hours
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "monthly"}
                className={view === "monthly" ? "active" : ""}
                onClick={() => setView("monthly")}
              >
                Monthly billing
              </button>
            </div>

            {phases.length === 0 ? (
              <p className="muted small billing-manpower-empty">No hours on this projection yet.</p>
            ) : view === "weekly" ? (
              <>
              <p className="muted small billing-manpower-caption">
                Open a date to plan, push, or clear that week. Drag a cell onto another week to move it. This copy stays here.
              </p>
              <div className="billing-manpower-scroll" tabIndex={0} aria-label="What-if weekly hours">
                <table className="billing-manpower-table billing-manpower-table--plan">
                  <thead>
                    <tr>
                      <th className="billing-manpower-sticky billing-manpower-phase-col">Cost code</th>
                      {weeks.map((week, index) => {
                        const marks = weekBlockMarks(week, holidays, rainDays, delayDays);
                        const weekOn = (planWeekTotals[index] ?? 0) > 0 && !offWeeks.includes(week);
                        return (
                        <th
                          key={week}
                          className={`billing-manpower-week-col num${week === currentWeek ? " billing-manpower-week-col--current" : ""}`}
                        >
                          <div className={`billing-week-head${spanMode === "weeks" ? " is-toggle" : ""}`}>
                            {spanMode === "weeks" ? (
                              <button
                                type="button"
                                className={`lp-what-if-week-toggle${weekOn ? " is-on" : ""}`}
                                aria-pressed={weekOn}
                                aria-label={
                                  weekOn
                                    ? `Leave the week of ${weekColumnLabel(week)} on the plan`
                                    : `Apply crew to the week of ${weekColumnLabel(week)}`
                                }
                                disabled={!((planWeekTotals[index] ?? 0) > 0)}
                                onClick={() => toggleAppliedWeek(week)}
                              >
                                {weekOn ? "On" : "Off"}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              className={`billing-manpower-header-pill${week === currentWeek ? " billing-manpower-header-pill--current" : ""}`}
                              data-week-menu=""
                              aria-haspopup="menu"
                              aria-expanded={weekMenu?.week === week}
                              title={marks.length ? `Week of ${weekColumnLabel(week)} · ${marks.join(", ")}` : `Week of ${weekColumnLabel(week)}`}
                              onClick={(event) => {
                                const rect = event.currentTarget.getBoundingClientRect();
                                setWeekMenu((current) =>
                                  current?.week === week
                                    ? null
                                    : { week, top: rect.bottom + 4, left: Math.max(8, rect.left) },
                                );
                              }}
                            >
                              {weekColumnLabel(week)}
                              {marks.map((mark) => (
                                <span key={mark} className={`billing-week-block-mark is-${mark.toLowerCase()}`}>
                                  {mark}
                                </span>
                              ))}
                              <span className="billing-week-caret" aria-hidden>
                                ▾
                              </span>
                            </button>
                          </div>
                        </th>
                        );
                      })}
                      <th className="billing-manpower-sticky billing-manpower-total-col num">Man-wks</th>
                      <th className="billing-manpower-sticky billing-manpower-total-col num">Hours</th>
                    </tr>
                  </thead>
                  <tbody>
                    {planRows.map((row) => {
                      const scaled = row.hours.map((value, index) => {
                        const scale = weekScales[index] ?? 1;
                        return value > 0 ? value * (scale > 0 ? scale : 1) : 0;
                      });
                      const planned = scaled.reduce((sum, value) => sum + value, 0);
                      const colors = phaseColorAtIndex(row.phase.colorIndex);
                      const left = row.phase.budgetHours - planned;
                      const over = left < 0;
                      const done = row.phase.budgetHours > 0 && Math.abs(left) < 0.05;
                      const budgetLine =
                        row.phase.budgetHours > 0
                          ? `${formatHours(planned)} of ${formatHours(row.phase.budgetHours)} · `
                          : `${formatHours(planned)} planned · no budget`;
                      const hoursLeft = !row.phase.budgetHours
                        ? ""
                        : done
                          ? "done"
                          : `${formatHours(over ? Math.abs(left) : left)} ${over ? "over" : "left"}`;
                      const leftClass = over ? "billing-manpower-left--over" : done ? "billing-manpower-left--done" : undefined;
                      return (
                        <tr key={row.phase.id}>
                          <td
                            className="billing-manpower-sticky billing-manpower-phase-col billing-manpower-phase-name"
                            style={{ "--phase-stripe": colors.border } as CSSProperties}
                            title={
                              row.phase.costCode && row.phase.name && row.phase.name !== row.phase.costCode
                                ? `${row.phase.costCode} · ${row.phase.name}`
                                : row.phase.name || row.phase.costCode || row.phase.id
                            }
                          >
                            <span className="billing-manpower-phase-code">{row.phase.costCode || "—"}</span>
                            {row.phase.name.trim() && row.phase.name.trim() !== (row.phase.costCode || "").trim() ? (
                              <span className="billing-manpower-phase-desc">{row.phase.name.trim()}</span>
                            ) : null}
                            <span className="billing-manpower-phase-meta">
                              {budgetLine}
                              {hoursLeft ? <span className={leftClass}>{hoursLeft}</span> : null}
                            </span>
                          </td>
                          {weeks.map((week, index) => {
                            const hrs = scaled[index] ?? 0;
                            return (
                              <td
                                key={week}
                                className={`billing-manpower-week-col${week === currentWeek ? " billing-manpower-week-col--current" : ""}`}
                                data-manpower-phase={row.phase.id}
                                data-manpower-week={week}
                              >
                                <button
                                  type="button"
                                  className={`billing-manpower-chip${hrs > 0 ? "" : " billing-manpower-chip--empty"}`}
                                  style={
                                    hrs > 0
                                      ? { background: colors.bg, borderColor: colors.border, color: colors.text }
                                      : undefined
                                  }
                                  data-manpower-phase={row.phase.id}
                                  data-manpower-week={week}
                                  title={hrs > 0 ? "Open Plan week, or drag onto another week to move" : "Open Plan week"}
                                  aria-label={`${row.phase.costCode || row.phase.name} week ${weekColumnLabel(week)}`}
                                  onPointerDown={(event) => {
                                    if (event.button !== 0) return;
                                    chipDrag.current = {
                                      phaseId: row.phase.id,
                                      anchorWeek: week,
                                      currentWeek: week,
                                      startX: event.clientX,
                                      startY: event.clientY,
                                      moved: false,
                                      pointerId: event.pointerId,
                                    };
                                    event.currentTarget.setPointerCapture(event.pointerId);
                                  }}
                                  onPointerMove={(event) => {
                                    const drag = chipDrag.current;
                                    if (!drag || drag.pointerId !== event.pointerId) return;
                                    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return;
                                    drag.moved = true;
                                    drag.currentWeek = weekUnderPointer(event.clientX, event.clientY, drag.phaseId) ?? drag.currentWeek;
                                  }}
                                  onPointerUp={(event) => {
                                    const drag = chipDrag.current;
                                    if (!drag || drag.pointerId !== event.pointerId) return;
                                    chipDrag.current = null;
                                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                                      event.currentTarget.releasePointerCapture(event.pointerId);
                                    }
                                    if (!drag.moved) {
                                      setWeekMenu(null);
                                      setDetailWeek(week);
                                      return;
                                    }
                                    moveCell(drag.phaseId, drag.anchorWeek, drag.currentWeek);
                                  }}
                                  onPointerCancel={() => {
                                    chipDrag.current = null;
                                  }}
                                >
                                  {formatHours(hrs)}
                                </button>
                              </td>
                            );
                          })}
                          <td className="billing-manpower-sticky billing-manpower-total-col num">{formatManWeeks(planned)}</td>
                          <td className="billing-manpower-sticky billing-manpower-total-col num">{formatHours(planned)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="billing-manpower-total-row">
                      <td className="billing-manpower-sticky billing-manpower-phase-col">Total hrs</td>
                      {weeks.map((week, index) => (
                        <td
                          key={week}
                          className={`billing-manpower-week-col num billing-manpower-week-total${week === currentWeek ? " billing-manpower-week-col--current" : ""}`}
                        >
                          {formatHours(weekTotals[index] ?? 0)}
                        </td>
                      ))}
                      <td className="billing-manpower-sticky billing-manpower-total-col" colSpan={2} />
                    </tr>
                    <tr className="billing-manpower-total-row">
                      <td className="billing-manpower-sticky billing-manpower-phase-col">Labor</td>
                      {weeks.map((week, index) => (
                        <td key={week} className="billing-manpower-week-col num">
                          {formatMoney0(weekLabor[index] ?? 0)}
                        </td>
                      ))}
                      <td className="billing-manpower-sticky billing-manpower-total-col num" colSpan={2}>
                        {formatMoney0(cardCost)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              </>
            ) : (
              <div className="billing-manpower-scroll" tabIndex={0} aria-label="What-if monthly billing">
                <table className="billing-manpower-table">
                  <thead>
                    <tr>
                      <th className="billing-manpower-sticky billing-manpower-phase-col">Row</th>
                      {months.map((month) => (
                        <th key={month.key} className="billing-manpower-month-col num">
                          <span className="billing-manpower-header-pill billing-manpower-header-pill--readonly">{month.label}</span>
                        </th>
                      ))}
                      <th className="billing-manpower-sticky billing-manpower-total-col num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="lp-month-section">
                      <td colSpan={monthCount + 2}>Hours</td>
                    </tr>
                    <tr>
                      <td className="billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label">Planned (hrs)</td>
                      {months.map((month) => (
                        <td key={month.key} className="billing-manpower-month-col num">
                          {formatHoursCompact(month.hours)}
                        </td>
                      ))}
                      <td className="billing-manpower-sticky billing-manpower-total-col num">{formatHoursCompact(planHours)}</td>
                    </tr>
                    <tr>
                      <td className="billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label">Man-weeks</td>
                      {months.map((month) => (
                        <td key={month.key} className="billing-manpower-month-col num">
                          {formatManWeeksCompact(month.hours)}
                        </td>
                      ))}
                      <td className="billing-manpower-sticky billing-manpower-total-col num">
                        {formatManWeeksCompact(planHours)}
                      </td>
                    </tr>
                    <tr>
                      <td className="billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label">% complete</td>
                      {(() => {
                        let running = 0;
                        return months.map((month) => {
                          running += month.hours;
                          const pct = planHours > 0 ? (running / planHours) * 100 : 0;
                          return (
                            <td key={month.key} className="billing-manpower-month-col num">
                              {planHours > 0 ? formatPct0(pct) : "—"}
                            </td>
                          );
                        });
                      })()}
                      <td className="billing-manpower-sticky billing-manpower-total-col num">
                        {planHours > 0 ? formatPct0(100) : "—"}
                      </td>
                    </tr>
                    <tr className="lp-month-section">
                      <td colSpan={monthCount + 2}>Cost</td>
                    </tr>
                    <tr>
                      <td className="billing-manpower-sticky billing-manpower-phase-col billing-manpower-row-label">Labor</td>
                      {months.map((month) => (
                        <td key={month.key} className="billing-manpower-month-col num">
                          {formatMoney0(month.hours * journeymanRate)}
                        </td>
                      ))}
                      <td className="billing-manpower-sticky billing-manpower-total-col num">
                        {formatMoney0(planHours * journeymanRate)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : null}
      </div>
      {weekMenu ? (
        <div
          className="billing-week-menu"
          data-week-menu=""
          role="menu"
          style={{ top: weekMenu.top, left: weekMenu.left }}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const week = weekMenu.week;
              setWeekMenu(null);
              setDetailWeek(week);
            }}
          >
            Plan week
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const week = weekMenu.week;
              setWeekMenu(null);
              pushWeek(week);
            }}
          >
            Push 1 week
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              const week = weekMenu.week;
              setWeekMenu(null);
              clearWeek(week);
            }}
          >
            Clear week
          </button>
        </div>
      ) : null}
    </div>
    {printOpen && onPrintWeekly ? (
      <WeeklyHoursPrintDialog
        busy={printBusy}
        error={printError}
        onClose={() => {
          if (!printBusy) setPrintOpen(false);
        }}
        onPrint={(measure, layout, hideEquipmentPricing) => void printScenario(measure, layout, hideEquipmentPricing)}
      />
    ) : null}
    {detailWeek && detailBilling ? (
      <ManpowerWeekDetailModal
        key={detailWeek}
        weekStartIso={detailWeek}
        billing={detailBilling}
        phases={phases.map(toManpowerPhase)}
        saving={false}
        commitLabel="Apply to what-if"
        onClose={() => setDetailWeek(null)}
        onSave={applyPlanWeek}
        dayApply={
          spanMode === "days"
            ? {
                isOn: (iso) => {
                  const index = weekDayIsos(detailWeek).indexOf(iso);
                  return (dayHoursForWeek(detailWeek)[index] ?? 0) > 0 && !offDays.includes(iso);
                },
                hasHours: (iso) => {
                  const index = weekDayIsos(detailWeek).indexOf(iso);
                  return (dayHoursForWeek(detailWeek)[index] ?? 0) > 0;
                },
                onToggle: toggleAppliedDay,
              }
            : undefined
        }
      />
    ) : null}
    </>
  );
}
