import assert from "node:assert/strict";
import test from "node:test";
import {
  PLAN_JOURNEYMEN,
  crewSpanWhatIf,
  crewWhatIf,
  distributeRoundedHours,
  distributeRoundedMoney,
  journeymanRateFromClasses,
  resampleHours,
  scenarioWeekStarts,
  typicalPlanCrew,
} from "./laborWhatIf.ts";

test("plan journeymen is the most common daily crew, not the peak", () => {
  const crew = typicalPlanCrew(
    [
      { weekStartIso: "2026-11-30", hours: 128, dayHours: [24, 24, 40, 24, 16, 0, 0] },
      { weekStartIso: "2026-12-07", hours: 120, dayHours: [24, 24, 24, 24, 24, 0, 0] },
    ],
    ["2026-11-30", "2026-12-07"],
  );
  assert.equal(crew, 3);
});

test("a week with no day split counts as five equal weekdays", () => {
  const crew = typicalPlanCrew([{ weekStartIso: "2026-11-30", hours: 120 }], ["2026-11-30"]);
  assert.equal(crew, 3);
});

test("an equal crew tie keeps the smaller crew", () => {
  const crew = typicalPlanCrew(
    [{ weekStartIso: "2026-11-30", hours: 56, dayHours: [24, 32, 0, 0, 0, 0, 0] }],
    ["2026-11-30"],
  );
  assert.equal(crew, 3);
});

test("plan crew on the plan length keeps the plan hours and cost", () => {
  const days = 1000 / (PLAN_JOURNEYMEN * 8);
  const result = crewWhatIf({
    planHours: 1000,
    planRate: 40,
    journeymen: PLAN_JOURNEYMEN,
    apprentices: 0,
    apprenticeRate: 24,
    days,
  });
  assert.ok(result);
  assert.equal(result.planDays, days);
  assert.equal(result.hours, 1000);
  assert.equal(result.cost, 40000);
  assert.equal(result.savings, 0);
  assert.equal(result.breakEvenDays, days);
});

test("an added apprentice adds hours and cost for the same days", () => {
  const days = 1000 / 32;
  const result = crewWhatIf({
    planHours: 1000,
    planRate: 40,
    journeymen: 4,
    apprentices: 1,
    apprenticeRate: 24,
    days,
  });
  assert.ok(result);
  assert.equal(result.hours, 5 * 8 * days);
  assert.equal(result.cost, days * 8 * (4 * 40 + 24));
  assert.equal(result.savings, 40000 - result.cost);
  assert.ok(result.hours > 1000);
  assert.ok(result.cost > 40000);
});

test("zero days does not divide by zero", () => {
  const result = crewWhatIf({
    planHours: 1000,
    planRate: 40,
    journeymen: 4,
    apprentices: 1,
    apprenticeRate: 24,
    days: 0,
  });
  assert.ok(result);
  assert.equal(result.hours, 0);
  assert.equal(result.cost, 0);
  assert.equal(result.laborRate, 0);
  assert.equal(result.savings, 40000);
  assert.ok(result.breakEvenDays > 0);
});

test("an empty crew has no result", () => {
  assert.equal(
    crewWhatIf({
      planHours: 1000,
      planRate: 40,
      journeymen: 0,
      apprentices: 0,
      apprenticeRate: 24,
      days: 10,
    }),
    null,
  );
});

test("displayed hours and dollars add up to the rounded totals", () => {
  const hours = distributeRoundedHours([1.04, 1.04], 2.08);
  assert.equal(hours.reduce((sum, value) => sum + value, 0), 2.1);
  const money = distributeRoundedMoney([10.4, 10.4], 20.8);
  assert.equal(money.reduce((sum, value) => sum + value, 0), 21);
});

test("the same week count keeps each cell", () => {
  assert.deepEqual(resampleHours([10, 0, 30], 3), [10, 0, 30]);
});

test("half the weeks keeps the crew and returns half the hours", () => {
  const out = resampleHours([40, 40], 1);
  assert.equal(out.length, 1);
  assert.ok(Math.abs((out[0] ?? 0) - 40) < 0.001);
});

test("extra weeks stretch the shape and add hours", () => {
  const out = resampleHours([10, 30], 4);
  const total = out.reduce((sum, hours) => sum + hours, 0);
  assert.equal(out.length, 4);
  assert.ok(Math.abs(total - 80) < 0.001);
  assert.ok((out[0] ?? 0) < (out[3] ?? 0));
});

test("scenario weeks follow the plan calendar", () => {
  assert.deepEqual(scenarioWeekStarts(["2026-01-05", "2026-01-12", "2026-01-19"], 2), [
    "2026-01-05",
    "2026-01-12",
  ]);
  assert.deepEqual(scenarioWeekStarts(["2026-01-05", "2026-01-12"], 3), [
    "2026-01-05",
    "2026-01-12",
    "2026-01-19",
  ]);
});

test("the whole job scales every week by the same crew", () => {
  const result = crewSpanWhatIf({
    weekHours: [40, 80],
    planRate: 40,
    journeymen: 4,
    apprentices: 1,
    apprenticeRate: 24,
    planJourneymen: 4,
    span: "job",
    amount: 120 / 32,
  });
  assert.ok(result);
  assert.equal(result.hours, 150);
  assert.equal(result.weeks[0]?.scale, 1.25);
  assert.equal(result.weeks[1]?.scale, 1.25);
});

test("the first weeks use the new crew and later weeks stay on the plan", () => {
  const result = crewSpanWhatIf({
    weekHours: [40, 80],
    planRate: 40,
    journeymen: 4,
    apprentices: 1,
    apprenticeRate: 24,
    planJourneymen: 4,
    span: "weeks",
    amount: 1,
  });
  assert.ok(result);
  assert.equal(result.weeks[0]?.hours, 50);
  assert.equal(result.weeks[1]?.hours, 80);
  assert.equal(result.weeks[1]?.scale, 1);
  assert.equal(result.hours, 130);
  assert.equal(result.cost, 1840 + 3200);
});

test("the first days use the new crew and the rest of that week stays on the plan", () => {
  const result = crewSpanWhatIf({
    weekHours: [40, 80],
    planRate: 40,
    journeymen: 4,
    apprentices: 1,
    apprenticeRate: 24,
    planJourneymen: 4,
    span: "days",
    amount: 1,
  });
  assert.ok(result);
  assert.equal(result.weeks[0]?.hours, 48);
  assert.equal(result.weeks[1]?.hours, 80);
  assert.equal(result.hours, 128);
});

test("a full week or day span matches the whole job", () => {
  const shared = {
    weekHours: [40, 80],
    planRate: 40,
    journeymen: 4,
    apprentices: 1,
    apprenticeRate: 24,
    planJourneymen: 4,
  };
  const job = crewSpanWhatIf({ ...shared, span: "job", amount: 120 / 32 });
  const weeks = crewSpanWhatIf({ ...shared, span: "weeks", amount: 2 });
  const days = crewSpanWhatIf({ ...shared, span: "days", amount: 120 / 32 });
  assert.ok(job && weeks && days);
  assert.equal(weeks.hours, job.hours);
  assert.equal(days.hours, job.hours);
  assert.equal(weeks.cost, job.cost);
  assert.equal(days.cost, job.cost);
});

test("picked weeks get the crew and the others stay on the plan", () => {
  const result = crewSpanWhatIf({
    weekHours: [40, 80, 40],
    planRate: 40,
    journeymen: 4,
    apprentices: 1,
    apprenticeRate: 24,
    planJourneymen: 4,
    span: "weeks",
    amount: 1,
    weekOn: [false, true, false],
  });
  assert.ok(result);
  assert.equal(result.weeks[0]?.hours, 40);
  assert.equal(result.weeks[1]?.hours, 100);
  assert.equal(result.weeks[2]?.hours, 40);
  assert.equal(result.hours, 180);
});

test("picked days get the crew and the other days stay on the plan", () => {
  const result = crewSpanWhatIf({
    weekHours: [40, 80],
    planRate: 40,
    journeymen: 4,
    apprentices: 1,
    apprenticeRate: 24,
    planJourneymen: 4,
    span: "days",
    amount: 1,
    dayHours: [
      [8, 8, 8, 8, 8, 0, 0],
      [16, 16, 16, 16, 16, 0, 0],
    ],
    dayOn: [
      [false, false, true, false, false, false, false],
      [false, false, false, false, false, false, false],
    ],
  });
  assert.ok(result);
  assert.equal(result.weeks[0]?.hours, 42);
  assert.equal(result.weeks[1]?.hours, 80);
  assert.equal(result.hours, 122);
});

test("only apprentices keeps the plan journeymen and adds apprentices", () => {
  const result = crewSpanWhatIf({
    weekHours: [40, 80],
    planRate: 40,
    journeymen: 0,
    apprentices: 1,
    apprenticeRate: 24,
    planJourneymen: 4,
    span: "weeks",
    amount: 1,
    apprenticesOnly: true,
  });
  assert.ok(result);
  assert.equal(result.weeks[0]?.hours, 50);
  assert.equal(result.weeks[0]?.cost, 1840);
  assert.equal(result.weeks[1]?.hours, 80);
  assert.equal(result.cost, 1840 + 3200);
});

test("only apprentices on the first day leaves the rest of the week on the plan", () => {
  const result = crewSpanWhatIf({
    weekHours: [40, 80],
    planRate: 40,
    journeymen: 2,
    apprentices: 1,
    apprenticeRate: 24,
    planJourneymen: 4,
    span: "days",
    amount: 1,
    apprenticesOnly: true,
  });
  assert.ok(result);
  assert.equal(result.weeks[0]?.hours, 48);
  assert.equal(result.weeks[1]?.hours, 80);
});

test("an empty crew has no span result", () => {
  assert.equal(
    crewSpanWhatIf({
      weekHours: [40],
      planRate: 40,
      journeymen: 0,
      apprentices: 0,
      apprenticeRate: 24,
      span: "weeks",
      amount: 1,
    }),
    null,
  );
});

test("journeyman rate prefers the named class", () => {
  assert.equal(
    journeymanRateFromClasses([
      { className: "Apprentice", costRate: 20 },
      { className: "Journeyman", costRate: 48 },
    ]),
    48,
  );
  assert.equal(journeymanRateFromClasses([{ className: "Painter", costRate: 42 }]), 42);
  assert.equal(journeymanRateFromClasses([]), 45);
});
