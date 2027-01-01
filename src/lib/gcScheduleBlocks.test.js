import assert from "node:assert/strict";
import test from "node:test";
import { activityNameWithBlock, assignScheduleBlocks } from "./gcScheduleBlocks.ts";
function row(name, start, finish, extra = {}) {
    return { activityId: "", name, indent: 0, startIso: start, finishIso: finish, ...extra };
}
test("a task keeps the summary bar it sits inside", () => {
    const labels = assignScheduleBlocks([
        row("B20 (NIGHT SHIFT)", "2026-09-21", "2026-10-16"),
        row("B20-1 - Demo Walls", "2026-09-21", "2026-09-21", { activityId: "B20-1-1000" }),
        row("B20-1 - Prime/Paint Wall Patches", "2026-10-10", "2026-10-11", { activityId: "B20-1-1050" }),
        row("B20-2", "2026-09-28", "2026-10-16"),
        row("B20-2 - Remove Inboxes", "2026-09-28", "2026-09-29", { activityId: "B20-2-1000" }),
        row("B20-2 - Patch & Paint", "2026-10-07", "2026-10-09", { activityId: "B20-2-1020" }),
    ]);
    assert.equal(labels[2]?.block, "B20 (NIGHT SHIFT)");
    assert.equal(labels[5]?.block, "B20-2");
});
test("an area bar wins over another task whose dates happen to overlap", () => {
    const labels = assignScheduleBlocks([
        row("L2 - RESTROOMS (CORE + GNR)", "2027-02-04", "2027-06-23"),
        row("Frame Walls", "2027-02-04", "2027-02-08"),
        row("Install Door Frame", "2027-04-30", "2027-05-03"),
        row("Level 3 Artisan Panels - Fabrication", "2027-06-01", "2027-06-15"),
        row("Painting - 2nd Coat Finish", "2027-06-07", "2027-06-08"),
        row("Touch Up Painting", "2027-06-22", "2027-06-22"),
    ]);
    assert.equal(labels[4]?.block, "L2 - RESTROOMS (CORE + GNR)");
    assert.equal(activityNameWithBlock("Painting - 2nd Coat Finish", labels[4]?.block ?? ""), "L2 - RESTROOMS (CORE + GNR) — Painting - 2nd Coat Finish");
});
test("a floor bar wins over the task printed just above the paint", () => {
    const labels = assignScheduleBlocks([
        row("L3 - INTERIOR FINISHES", "2027-04-29", "2027-07-20"),
        row("Painting - Prime and 1 Coat Finish - Walls", "2027-04-30", "2027-05-13"),
        row("Install Acoustical Ceiling Grid", "2027-04-27", "2027-05-10"),
        row("Install Muraflex Partition", "2027-06-22", "2027-07-19"),
        row("Install Telescoping Glass Wall", "2027-06-28", "2027-07-02"),
        row("Painting - Touch Up", "2027-07-01", "2027-07-06"),
        row("Air Balance", "2027-07-16", "2027-07-20"),
    ]);
    assert.equal(labels[5]?.block, "L3 - INTERIOR FINISHES");
    assert.equal(activityNameWithBlock("Painting - Touch Up", labels[5]?.block ?? ""), "L3 - INTERIOR FINISHES — Painting - Touch Up");
});
test("a closer room bar wins over the floor bar above it", () => {
    const labels = assignScheduleBlocks([
        row("PROCUREMENT", "2026-12-03", "2027-06-22"),
        row("CROWN LIFT-UP DOORS", "2026-12-03", "2027-05-06"),
        row("Crown - Prepare Shop Drawings", "2026-12-03", "2027-01-05"),
        row("Crown - Fabrication", "2027-01-21", "2027-04-22"),
        row("STRUCTURAL STEEL", "2026-12-03", "2027-03-04"),
        row("Structural Steel - Prepare Shop Drawings", "2026-12-03", "2027-01-05"),
        row("Structural Steel - Fab & Deliver", "2027-01-21", "2027-03-04"),
    ]);
    assert.equal(labels[3]?.block, "CROWN LIFT-UP DOORS");
    assert.equal(labels[6]?.block, "STRUCTURAL STEEL");
});
