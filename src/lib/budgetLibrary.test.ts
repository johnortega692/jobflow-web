import assert from "node:assert/strict";
import test from "node:test";
import * as XLSX from "xlsx";
import { budgetExcelExportRows } from "./budgetLibrary.ts";
import { defaultBudgetLibrary, type BudgetMakerData } from "../types/budgetMaker.ts";

function sampleBudget(): BudgetMakerData {
  return {
    job_name: "Sample Job",
    contract: "paint",
    grand_total: "",
    hide_zero_amounts: false,
    scanned_pdf_name: "",
    loaded_template_name: "",
    combine_cost_codes_on_export: true,
    buckets: [
      { cost_code: "901", cost_class: "1", work_item: "Walking Paint" },
      { cost_code: "970", cost_class: "2", work_item: "Materials" },
    ],
    lines: [
      {
        id: "1",
        Bucket: "0",
        Category: "",
        "PDF Code": "901",
        Description: "Walls",
        Quantity: null,
        UoM: "",
        "Unit Cost": null,
        Amount: 1200,
        "Man Hours": 48,
        Notes: "",
        Hidden: false,
      },
      {
        id: "2",
        Bucket: "1",
        Category: "",
        "PDF Code": "970",
        Description: "Paint",
        Quantity: null,
        UoM: "",
        "Unit Cost": null,
        Amount: 400,
        "Man Hours": null,
        Notes: "",
        Hidden: false,
      },
    ],
  };
}

test("budget Excel export writes bucket hours as numbers", () => {
  const rows = budgetExcelExportRows(sampleBudget(), defaultBudgetLibrary());
  assert.equal(rows.length, 2);
  assert.equal(rows[0]?.Hours, 48);
  assert.equal(rows[0]?.Amount, 1200);
  assert.equal(rows[1]?.Hours, 0);
  assert.equal(rows[1]?.Amount, 400);

  const sheet = XLSX.utils.json_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Bucket Totals");
  const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const parsed = XLSX.read(bytes, { type: "array" });
  const exported = XLSX.utils.sheet_to_json<Record<string, unknown>>(parsed.Sheets["Bucket Totals"]!);
  assert.equal(exported[0]?.Hours, 48);
  assert.equal(exported[1]?.Hours, 0);
});
