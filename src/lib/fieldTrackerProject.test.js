import assert from "node:assert/strict";
import test from "node:test";
import { wcOrderDisplayFromTrackerLine } from "./fieldTrackerProject.ts";
import { createEmptyWcTrackerLine } from "../types/fieldTracker.ts";
function item(patch) {
    return {
        label: "FBA",
        floor: "",
        manufacturer: "Maharam",
        product: "Tek-Wall 1003",
        color: "300089–006 Flowerpot",
        previous_color: "",
        qty: "3",
        unit: "YD",
        size: "",
        notes: "",
        product_page_url: "",
        image_url: "",
        panels: false,
        include_in_submittal: true,
        order: true,
        ...patch,
    };
}
test("a tracker line keeps manufacturer, product, and color in separate order columns", () => {
    const line = {
        ...createEmptyWcTrackerLine(),
        label: "FBA",
        wallcoveringName: "Maharam Tek-Wall 1003 300089–006 Flowerpot",
        manufacturer: "Maharam",
        product: "Tek-Wall 1003",
        color: "300089–006 Flowerpot",
    };
    const display = wcOrderDisplayFromTrackerLine(line, [item({})]);
    assert.equal(display.manufacturer, "Maharam");
    assert.equal(display.product, "Tek-Wall 1003");
    assert.equal(display.color, "300089–006 Flowerpot");
});
test("a combined tracker title splits back into the three order columns", () => {
    const source = item({});
    const line = {
        ...createEmptyWcTrackerLine(),
        label: "FBA",
        wallcoveringName: "Maharam Tek-Wall 1003 300089–006 Flowerpot",
        product: "Maharam Tek-Wall 1003 300089–006 Flowerpot",
    };
    const display = wcOrderDisplayFromTrackerLine(line, [source]);
    assert.equal(display.manufacturer, "Maharam");
    assert.equal(display.product, "Tek-Wall 1003");
    assert.equal(display.color, "300089–006 Flowerpot");
});
