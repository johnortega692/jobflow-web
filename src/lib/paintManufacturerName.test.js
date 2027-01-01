import assert from "node:assert/strict";
import test from "node:test";
import { paintManufacturerFullName } from "./paintManufacturerName.ts";
test("schedule codes become the vendor name on a package section", () => {
    assert.equal(paintManufacturerFullName("DE"), "Dunn Edwards");
    assert.equal(paintManufacturerFullName("SW"), "Sherwin Williams");
    assert.equal(paintManufacturerFullName("BM"), "Benjamin Moore");
    assert.equal(paintManufacturerFullName("BEHR"), "Behr");
    assert.equal(paintManufacturerFullName("Vista"), "Vista");
    assert.equal(paintManufacturerFullName("PPG"), "PPG");
});
test("a name that is already full stays as it is", () => {
    assert.equal(paintManufacturerFullName("Dunn Edwards"), "Dunn Edwards");
    assert.equal(paintManufacturerFullName("Kelly-Moore"), "Kelly-Moore");
});
