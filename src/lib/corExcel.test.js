import assert from "node:assert/strict";
import test from "node:test";
import * as XLSX from "xlsx";
import { corExcelDescription, corExcelTotalCost, corExcelTotalHours, corNumberFromHeading, parseCorExcel } from "./corExcel.ts";
test("ICBI COR# 002 becomes COR002", () => {
    assert.deepEqual(corNumberFromHeading("ICBI COR# 002"), { sequence: 2, corNumber: "COR002" });
    assert.deepEqual(corNumberFromHeading("COR#002"), { sequence: 2, corNumber: "COR002" });
    assert.equal(corNumberFromHeading("Subcontractor"), null);
});
test("the subject stays above the scope lines", () => {
    assert.equal(corExcelDescription("ASI 024  Garden Buildings", ["Open the lath.", "", "Patch it back."]), "ASI 024 Garden Buildings\nOpen the lath.\nPatch it back.");
});
test("a COR sheet reads the heading, subject, scope, and date", () => {
    const sheet = XLSX.utils.aoa_to_sheet([
        [],
        [],
        ["ICBI COR# 002"],
        [],
        [],
        [],
        [],
        ["Date:", 46338],
        [],
        ["Scope of Work Description:", "ASI 024  Garden Buildings Main Entry Revision"],
        ["At buildings U1 and U2 only, open the lath."],
        ["Patch the weather barrier."],
        [],
    ]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "COR");
    const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" });
    const parsed = parseCorExcel(bytes);
    assert.equal(parsed.corNumber, "COR002");
    assert.equal(parsed.sequence, 2);
    assert.equal(parsed.description, "ASI 024 Garden Buildings Main Entry Revision\nAt buildings U1 and U2 only, open the lath.\nPatch the weather barrier.");
    assert.equal(parsed.dateSent, "2026-11-12");
    assert.equal(parsed.amountRequested, null);
    assert.equal(parsed.hours, null);
});
test("total hours come from cell H77", () => {
    const sheet = XLSX.utils.aoa_to_sheet([["ICBI COR# 002"]]);
    sheet.H77 = { t: "n", v: 126.5 };
    assert.equal(corExcelTotalHours(sheet), 126.5);
});
test("Total Cost is the footer number, not the column header", () => {
    const sheet = XLSX.utils.aoa_to_sheet([
        ["ICBI COR# 002"],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [null, null, null, null, null, null, null, null, null, null, null, null, null, "Total Cost"],
    ]);
    sheet.M82 = { t: "s", v: "Total Cost" };
    sheet.N82 = { t: "n", v: 2684.13178125 };
    assert.equal(corExcelTotalCost(sheet), 2684.13);
});
