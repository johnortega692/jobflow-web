import assert from "node:assert/strict";
import test from "node:test";
import { plannedWorkingSpan } from "./plannedWorkingSpan.ts";

const job = {
  projectStartIso: "2026-12-02",
  projectEndIso: "2026-12-31",
  planJourneymen: 3,
};

test("a date with manpower counts once, and blocked days do not", () => {
  const span = plannedWorkingSpan({
    ...job,
    weekStarts: ["2026-12-07"],
    holidays: ["2026-12-10"],
    rainDays: ["2026-12-11"],
    delayDays: ["2026-12-12"],
    cells: [
      { weekStartIso: "2026-12-07", hours: 72, dayHours: [24, 24, 24, 24, 8, 8, 0] },
      { weekStartIso: "2026-12-07", hours: 16, dayHours: [8, 0, 0, 0, 0, 8, 0] },
    ],
  });
  // Mon–Wed have manpower. Thu is a holiday, Fri is rain, and Sat is a delay.
  assert.deepEqual(span, { days: 3, weeks: 1 });
});

test("a week total with no day plan estimates days from that week's hours", () => {
  const span = plannedWorkingSpan({
    ...job,
    weekStarts: ["2026-11-30"],
    cells: [{ weekStartIso: "2026-11-30", hours: 48 }],
  });
  // 48 / (3 × 8) = 2, and only Wed–Fri of that week sit inside the project.
  assert.deepEqual(span, { days: 2, weeks: 1 });
});

test("the estimate cannot pass the open weekdays in the project", () => {
  const span = plannedWorkingSpan({
    ...job,
    weekStarts: ["2026-12-07", "2026-12-28"],
    holidays: ["2026-12-25"],
    cells: [
      { weekStartIso: "2026-12-07", hours: 128 },
      { weekStartIso: "2026-12-21", hours: 72 },
      { weekStartIso: "2026-12-28", hours: 48 },
    ],
  });
  // 128 hours wants 6 days and stops at 5. Dec 28 wants 2 and the project ends Thursday.
  // Dec 21 is not in weekStarts, so its hours are not on the grid.
  assert.deepEqual(span, { days: 7, weeks: 2 });
});

test("weeks are the weekly hour columns that have a total", () => {
  const span = plannedWorkingSpan({
    ...job,
    weekStarts: ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"],
    cells: [
      { weekStartIso: "2026-11-30", hours: 48, dayHours: [0, 0, 24, 24, 0, 0, 0] },
      { weekStartIso: "2026-12-07", hours: 120, dayHours: [24, 24, 24, 24, 24, 0, 0] },
      { weekStartIso: "2026-12-14", hours: 72, dayHours: [24, 24, 24, 0, 0, 0, 0] },
      { weekStartIso: "2026-12-21", hours: 48, dayHours: [24, 24, 0, 0, 0, 0, 0] },
      { weekStartIso: "2026-12-28", hours: 24, dayHours: [24, 0, 0, 0, 0, 0, 0] },
    ],
  });
  assert.deepEqual(span, { days: 13, weeks: 5 });
});
