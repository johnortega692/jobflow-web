import assert from "node:assert/strict";
import test from "node:test";
import {
  fillItemNotesFromTracker,
  syncItemNotesFromTracker,
  syncTrackerOrderNotesFromItems,
  wcOrderDisplayFromTrackerLine,
} from "./fieldTrackerProject.ts";
import { createEmptyWcTrackerLine } from "../types/fieldTracker.ts";
import type { WallcoveringItem } from "../types/tradeDocuments.ts";

function item(patch: Partial<WallcoveringItem>): WallcoveringItem {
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

test("saving a wallcovering item note updates the matching tracker order note", () => {
  const line = {
    ...createEmptyWcTrackerLine(),
    label: "FBA",
    wallcoveringName: "Maharam Tek-Wall 1003 300089–006 Flowerpot",
    orderNotes: "Old note",
  };
  const synced = syncTrackerOrderNotesFromItems([line], [item({ notes: "Ship with panels" })]);
  assert.equal(synced.changed, true);
  assert.equal(synced.lines[0]?.orderNotes, "Ship with panels");
});

test("saving a tracker order note updates the matching wallcovering item note", () => {
  const line = {
    ...createEmptyWcTrackerLine(),
    label: "FBA",
    wallcoveringName: "Maharam Tek-Wall 1003 300089–006 Flowerpot",
    orderNotes: "Call before delivery",
  };
  const synced = syncItemNotesFromTracker([item({ notes: "Old note" })], [line]);
  assert.equal(synced.changed, true);
  assert.equal(synced.items[0]?.notes, "Call before delivery");
});

test("a filled tracker note is the note shown on the wallcovering item", () => {
  const line = {
    ...createEmptyWcTrackerLine(),
    label: "FBA",
    wallcoveringName: "Maharam Tek-Wall 1003 300089–006 Flowerpot",
    orderNotes: "Orders note",
  };
  const filled = fillItemNotesFromTracker([item({ notes: "Item note" })], [line]);
  assert.equal(filled[0]?.notes, "Orders note");
});
