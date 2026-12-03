import assert from "node:assert/strict";
import test from "node:test";
import { budgetPhaseIdForActivity } from "./gcSchedulePhaseMatch.ts";
import type { ManpowerPhase } from "../types/projectBilling.ts";

function phase(id: string, name: string, costCode: string, hours: number, contract: ManpowerPhase["contract"] = "paint"): ManpowerPhase {
  return { id, name, costCode, contract, budgetHours: hours, actualHours: 0 };
}

test("one budget cost code is used for every checked activity", () => {
  const phases = [phase("walls", "Interior walls", "099123", 120)];
  assert.equal(budgetPhaseIdForActivity(phases, "paint", "Brush outs"), "walls");
});

test("a named activity lands on the matching budget code", () => {
  const phases = [
    phase("walls", "Interior walls", "099123", 80),
    phase("doors", "Doors and frames", "099124", 40),
  ];
  assert.equal(budgetPhaseIdForActivity(phases, "paint", "Paint doors level 2"), "doors");
});

test("no budget hours leaves the activity unmatched", () => {
  const phases = [phase("walls", "Interior walls", "099123", 0)];
  assert.equal(budgetPhaseIdForActivity(phases, "paint", "Brush outs"), "");
});

test("overhead exposed uses the keyword library and not the concealed code", () => {
  const phases = [
    phase("concealed", "Overhead > Concealed", "099110", 40),
    phase("exposed", "Overhead > Exposed", "099111", 80),
  ];
  assert.equal(budgetPhaseIdForActivity(phases, "paint", "Paint exposed structure L2"), "exposed");
  assert.equal(budgetPhaseIdForActivity(phases, "paint", "Paint above ceiling"), "concealed");
});

test("a shared title word does not guess between two cost codes", () => {
  const phases = [
    phase("concealed", "Overhead > Concealed", "099110", 40),
    phase("exposed", "Overhead > Exposed", "099111", 80),
  ];
  assert.equal(budgetPhaseIdForActivity(phases, "paint", "Paint overhead"), "");
});

test("a saved keyword matches its cost code number", () => {
  const phases = [
    phase("walls", "Interior walls", "099123", 40),
    phase("booth", "Special coatings", "099200", 20),
  ];
  const entries = [{ costCode: "099200", keywords: ["spray booth"] }];
  assert.equal(budgetPhaseIdForActivity(phases, "paint", "Paint spray booth", entries), "booth");
});
