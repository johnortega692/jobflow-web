import assert from "node:assert/strict";
import test from "node:test";
import { trackerCronSlotsDueOnUtcDate, trackerSlotsForWeekday } from "./trackerEmailSchedule.ts";
test("7 AM Pacific in winter is 15:00 UTC, and 14:00 UTC sends nothing", () => {
    const winterMorning = new Date("2026-11-23T15:00:00.000Z");
    const anHourEarly = new Date("2026-11-23T14:00:00.000Z");
    const options = {
        timezone: "America/Los_Angeles",
        sendHour: 7,
        notesDigestHour: 7,
        notesDigestEnabled: true,
        digestWeekday: 1,
        wallcoveringDigestWeekday: 5,
        siteReadyWeekday: 1,
    };
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(anHourEarly, options), []);
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(winterMorning, options), [
        "daily",
        "monday",
        "weekly",
        "notes",
    ]);
});
test("every-day paint digest and site-ready send Tuesday and Saturday", () => {
    const options = {
        timezone: "America/Los_Angeles",
        sendHour: 7,
        notesDigestHour: 7,
        notesDigestEnabled: true,
        digestWeekday: 5,
        digestEveryWeekday: true,
        wallcoveringDigestWeekday: 5,
        siteReadyWeekday: 1,
        siteReadyEveryWeekday: true,
    };
    const tuesdayMorning = new Date("2026-11-24T15:00:00.000Z");
    const saturdayMorning = new Date("2026-11-28T15:00:00.000Z");
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(tuesdayMorning, options), [
        "daily",
        "monday",
        "weekly",
        "notes",
    ]);
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(saturdayMorning, options), ["monday", "weekly"]);
    assert.deepEqual(trackerSlotsForWeekday(2, { ...options, digestEveryWeekday: false, siteReadyEveryWeekday: false }), ["daily", "notes"]);
});
test("2pm Pacific sends the rain mail on Sunday in winter and summer", () => {
    const options = {
        timezone: "America/Los_Angeles",
        sendHour: 7,
        notesDigestHour: 7,
        notesDigestEnabled: true,
        rainWatchEnabled: true,
        rainWatchHour: 14,
        rainWatchWeekday: 0,
    };
    const winterSunday = new Date("2026-11-22T22:00:00.000Z");
    const summerSunday = new Date("2026-07-12T21:00:00.000Z");
    const winterMonday = new Date("2026-11-23T22:00:00.000Z");
    const sundayAtFour = new Date("2026-11-23T00:00:00.000Z");
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(winterSunday, options), ["rain"]);
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(summerSunday, options), ["rain"]);
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(winterMonday, options), []);
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(sundayAtFour, options), []);
    assert.deepEqual(trackerCronSlotsDueOnUtcDate(winterSunday, { ...options, rainWatchEnabled: false }), []);
});
test("Monday's mail includes the combined digest and leaves Friday's wallcovering digest out", () => {
    assert.deepEqual(trackerSlotsForWeekday(1, {
        digestWeekday: 1,
        wallcoveringDigestWeekday: 5,
        siteReadyWeekday: 1,
        notesDigestEnabled: true,
    }), ["daily", "monday", "weekly", "notes"]);
});
