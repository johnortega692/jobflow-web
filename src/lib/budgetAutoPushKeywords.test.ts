import assert from "node:assert/strict";
import test from "node:test";
import { autoPushLines } from "./budgetMakerCore.ts";
import {
  defaultBudgetAutoPushKeywordEntries,
  normalizeBudgetAutoPushKeywords,
  setActiveBudgetAutoPushKeywords,
} from "./budgetAutoPushKeywords.ts";
import type { BudgetScanLine } from "../types/budgetMaker.ts";

function line(partial: Partial<BudgetScanLine> & Pick<BudgetScanLine, "id" | "Description">): BudgetScanLine {
  return {
    Bucket: "",
    Category: "",
    "PDF Code": "",
    Quantity: null,
    UoM: "",
    "Unit Cost": null,
    Amount: 100,
    "Man Hours": 8,
    Notes: "",
    Hidden: false,
    ...partial,
  };
}

test("saved Auto-push keywords assign a custom description to its cost code", () => {
  setActiveBudgetAutoPushKeywords([
    { costCode: "910", keywords: ["primer"], categoryKeywords: [] },
    ...defaultBudgetAutoPushKeywordEntries(),
  ]);
  const result = autoPushLines(
    [line({ id: "1", Description: "Spot primer walls", "PDF Code": "100" })],
    [
      { cost_code: "910", cost_class: "1" },
      { cost_code: "901", cost_class: "1" },
    ],
  );
  assert.equal(result.lines[0]?.Bucket, "0");
  assert.equal(result.matchedRule, 1);
  setActiveBudgetAutoPushKeywords(null);
});

test("built-in Auto-push still sends Material category lines to 970", () => {
  setActiveBudgetAutoPushKeywords(null);
  const result = autoPushLines(
    [line({ id: "1", Description: "Finish coat", Category: "Material", "PDF Code": "555" })],
    [
      { cost_code: "901", cost_class: "1" },
      { cost_code: "970", cost_class: "2" },
    ],
  );
  assert.equal(result.lines[0]?.Bucket, "1");
  assert.equal(result.matchedRule, 1);
});

test("normalize keeps a category-only Auto-push row", () => {
  const rows = normalizeBudgetAutoPushKeywords([
    { costCode: "970", keywords: [], categoryKeywords: ["material"] },
    { costCode: "", keywords: ["skip"] },
  ]);
  assert.deepEqual(rows, [{ costCode: "970", keywords: [], categoryKeywords: ["material"] }]);
});
