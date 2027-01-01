import assert from "node:assert/strict";
import test from "node:test";
import { RAIN_WATCH_BANNER_COLORS, WEATHER_CHIP_COLORS, dailyOutlook, dashboardWeatherStatus, driestChartHour, forecastIconKind, heroWeatherPill, TODAY_DONE_NOTE, defaultOutlookIndex, hourlyChartHours, hourLabel, outlookTint, peakChartHour, weatherClockLabel, hourlyRainChances, isRainRiskChip, isRainWatchChip, projectListWeatherLabel, projectWeatherChip, scoreWorkWindow, todayWindow, weatherUpdatedLabel, } from "./projectWeatherDisplay.ts";
const NOW = Date.parse("2026-11-24T20:00:00.000Z");
function row(patch = {}) {
    return {
        fetched_at: new Date(NOW - 10 * 60 * 1000).toISOString(),
        raining_now: false,
        precip_prob_next_hours: [10, 20, 55, 15, 5, 0, 0, 0],
        next_rain_at: null,
        daily: [
            { precip_prob: 30 },
            { precip_prob: 70 },
            { precip_prob: 10 },
        ],
        ...patch,
    };
}
function luminance(hex) {
    const value = Number.parseInt(hex.slice(1), 16);
    const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
        const srgb = channel / 255;
        return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}
function contrast(foreground, background) {
    const lighter = Math.max(luminance(foreground), luminance(background));
    const darker = Math.min(luminance(foreground), luminance(background));
    return (lighter + 0.05) / (darker + 0.05);
}
test("interior jobs stay muted even when a weather row exists", () => {
    const chip = projectWeatherChip({ is_exterior: false }, row({ raining_now: true }), NOW);
    assert.equal(chip.kind, "interior");
    assert.equal(chip.label, "Interior, no weather");
    assert.equal(isRainWatchChip(chip), false);
    assert.equal(isRainRiskChip(chip), false);
});
test("exterior jobs without a forecast are not labeled interior", () => {
    const chip = projectWeatherChip({ is_exterior: true }, null, NOW);
    assert.equal(chip.label, "No forecast");
    assert.equal(chip.tone, "muted");
});
test("a forecast older than 45 minutes replaces the weather chip", () => {
    const chip = projectWeatherChip({ is_exterior: true }, row({
        fetched_at: new Date(NOW - 46 * 60 * 1000).toISOString(),
        raining_now: true,
    }), NOW);
    assert.equal(chip.kind, "stale");
    assert.equal(chip.label, "Weather stale");
    assert.equal(isRainWatchChip(chip), false);
    assert.equal(isRainRiskChip(chip), false);
});
test("a fresh fetch at 45 minutes still shows the forecast", () => {
    const chip = projectWeatherChip({ is_exterior: true }, row({
        fetched_at: new Date(NOW - 45 * 60 * 1000).toISOString(),
        raining_now: true,
    }), NOW);
    assert.equal(chip.kind, "raining");
    assert.equal(chip.label, "Raining now");
});
test("rain inside 3 hours is amber and uses the hourly percent", () => {
    const next = new Date(NOW + 2.2 * 60 * 60 * 1000).toISOString();
    const chip = projectWeatherChip({ is_exterior: true }, row({ next_rain_at: next, precip_prob_next_hours: [10, 20, 55, 15, 5, 0, 0, 0] }), NOW);
    assert.equal(chip.kind, "soon");
    assert.equal(chip.tone, "soon");
    assert.equal(chip.label, "Rain in ~2 hrs · 55%");
    assert.equal(projectListWeatherLabel(chip), "Rain ~2h · 55%");
    assert.equal(isRainWatchChip(chip), true);
    assert.equal(isRainRiskChip(chip), true);
});
test("one hour uses the singular label and omits a missing percent", () => {
    const next = new Date(NOW + 0.6 * 60 * 60 * 1000).toISOString();
    const chip = projectWeatherChip({ is_exterior: true }, row({ next_rain_at: next, precip_prob_next_hours: [null, null, null, null, null, null, null, null] }), NOW);
    assert.equal(chip.label, "Rain in ~1 hr");
});
test("rain already due inside the current hour shows about 1 hour", () => {
    const next = new Date(NOW - 20 * 60 * 1000).toISOString();
    const chip = projectWeatherChip({ is_exterior: true }, row({ next_rain_at: next, precip_prob_next_hours: [62, 10, 10, 10, 10, 10, 10, 10] }), NOW);
    assert.equal(chip.kind, "soon");
    assert.equal(chip.label, "Rain in ~1 hr · 62%");
});
test("same-day rain after 3 hours stays gray and out of the rain watch", () => {
    const next = new Date(NOW + 10 * 60 * 60 * 1000).toISOString();
    const chip = projectWeatherChip({ is_exterior: true }, row({ next_rain_at: next, daily: [{ precip_prob: 44 }, { precip_prob: 10 }, { precip_prob: 5 }] }), NOW);
    assert.equal(chip.kind, "later");
    assert.equal(chip.tone, "tomorrow");
    assert.equal(chip.label, "Rain in ~10 hrs · 44%");
    assert.equal(isRainWatchChip(chip), false);
    assert.equal(isRainRiskChip(chip), true);
});
test("rain in 24 to 48 hours is tomorrow and uses the next daily percent", () => {
    const next = new Date(NOW + 30 * 60 * 60 * 1000).toISOString();
    const chip = projectWeatherChip({ is_exterior: true }, row({ next_rain_at: next }), NOW);
    assert.equal(chip.kind, "tomorrow");
    assert.equal(chip.label, "Rain tomorrow · 70%");
    assert.equal(isRainRiskChip(chip), true);
    assert.equal(isRainWatchChip(chip), false);
});
test("seven dry days read as dry for 7 days", () => {
    const daily = Array.from({ length: 7 }, () => ({ precip_prob: 10, short_forecast: "Sunny" }));
    const chip = projectWeatherChip({ is_exterior: true }, row({ daily }), NOW);
    assert.equal(chip.kind, "dry");
    assert.equal(chip.label, "Dry for 7 days");
    assert.equal(chip.tone, "dry");
});
test("a wet day in the outlook shortens the dry count", () => {
    const daily = [
        { precip_prob: 10 },
        { precip_prob: 20 },
        { precip_prob: 15 },
        { precip_prob: 5 },
        { precip_prob: 55 },
        { precip_prob: 10 },
        { precip_prob: 0 },
    ];
    const chip = projectWeatherChip({ is_exterior: true }, row({ daily }), NOW);
    assert.equal(chip.label, "Dry for 4 days");
    assert.equal(projectListWeatherLabel(chip), "Dry 4d");
});
test("rain beyond 48 hours counts dry days from the forecast window", () => {
    const dryWeek = Array.from({ length: 7 }, () => ({ precip_prob: 5 }));
    const twoDays = projectWeatherChip({ is_exterior: true }, row({ next_rain_at: new Date(NOW + 50 * 60 * 60 * 1000).toISOString(), daily: dryWeek }), NOW);
    assert.equal(twoDays.label, "Dry for 2 days");
    const oneDay = projectWeatherChip({ is_exterior: true }, row({ next_rain_at: new Date(NOW + 49 * 60 * 60 * 1000).toISOString(), daily: dryWeek }), NOW);
    assert.equal(oneDay.label, "Dry for 2 days");
    const threeDays = projectWeatherChip({ is_exterior: true }, row({ next_rain_at: new Date(NOW + 80 * 60 * 60 * 1000).toISOString(), daily: dryWeek }), NOW);
    assert.equal(threeDays.label, "Dry for 3 days");
    const week = projectWeatherChip({ is_exterior: true }, row({
        next_rain_at: new Date(NOW + 200 * 60 * 60 * 1000).toISOString(),
        daily: Array.from({ length: 7 }, () => ({ precip_prob: 5 })),
    }), NOW);
    assert.equal(week.label, "Dry for 7 days");
});
test("dashboard banner is raining, rain soon, or dry", () => {
    assert.deepEqual(dashboardWeatherStatus(row({ raining_now: true }), NOW), {
        kind: "raining",
        label: "Raining now",
    });
    const soon = dashboardWeatherStatus(row({ next_rain_at: new Date(NOW + 2 * 60 * 60 * 1000).toISOString() }), NOW);
    assert.equal(soon.label, "Rain soon");
    const later = dashboardWeatherStatus(row({ next_rain_at: new Date(NOW + 30 * 60 * 60 * 1000).toISOString() }), NOW);
    assert.equal(later.label, "Dry");
});
test("dashboard header and hourly labels follow the forecast row", () => {
    assert.equal(weatherUpdatedLabel(new Date(NOW - 12 * 60 * 1000).toISOString(), NOW), "Updated 12 min ago · National Weather Service");
    const hours = hourlyRainChances([80, 20, null]);
    assert.equal(hours.length, 8);
    assert.equal(hours[0]?.label, "Now");
    assert.equal(hours[1]?.label, "+1h");
    assert.equal(hours[7]?.label, "+7h");
    assert.equal(hours[2]?.probability, null);
    const days = dailyOutlook([
        { label: "Tue", precip_prob: 40, short_forecast: "Showers", hi: 68, lo: 51 },
        { label: "Wed", precip_prob: 10, short_forecast: "Sunny", hi: 70, lo: 49 },
    ]);
    assert.equal(days.length, 2);
    assert.equal(days[0]?.label, "Tue");
    assert.equal(days[0]?.shortForecast, "Showers");
    assert.equal(days[0]?.hi, 68);
    assert.equal(outlookTint(60), "wet");
    assert.equal(outlookTint(40), "watch");
    assert.equal(outlookTint(39), "plain");
});
test("the dashboard hero uses the peak hour, the driest hour, and today's partial low", () => {
    assert.equal(weatherClockLabel("2026-11-24T21:00:00-08:00"), "9 PM");
    assert.equal(weatherClockLabel("2026-11-25T00:30:00-08:00"), "12:30 AM");
    const times = [
        "2026-11-24T21:00:00-08:00",
        "2026-11-24T22:00:00-08:00",
        "2026-11-24T23:00:00-08:00",
        "2026-11-25T00:00:00-08:00",
        "2026-11-25T01:00:00-08:00",
        "2026-11-25T02:00:00-08:00",
        "2026-11-25T03:00:00-08:00",
        "2026-11-25T04:00:00-08:00",
    ];
    const hours = hourlyChartHours([80, 10, 55, 10, 5, 0, 20, 15], times);
    assert.equal(hours[0]?.axisLabel, "Now");
    assert.equal(hours[5]?.axisLabel, "2 AM");
    assert.equal(peakChartHour(hours)?.clockLabel, "9 PM");
    assert.equal(driestChartHour(hours)?.index, 5);
    assert.equal(heroWeatherPill(false, hours).label, "Rain soon · peaks 80% at 9 PM");
    assert.equal(heroWeatherPill(true, hours).label, "Raining now");
    assert.equal(heroWeatherPill(false, hourlyChartHours([10, 20, 15], times)).label, "Dry next 8 hours");
    const days = dailyOutlook([{ label: "Tue", precip_prob: 40, hi: null, lo: 47, today_partial: true }]);
    assert.equal(days[0]?.todayPartial, true);
    assert.equal(days[0]?.lo, 47);
    assert.equal(forecastIconKind("Chance Light Rain"), "rain");
    assert.equal(forecastIconKind("Partly Sunny"), "sun");
    assert.equal(forecastIconKind("Mostly Cloudy"), "cloud");
});
function strip(pairs) {
    return pairs.map(([hour, precipProb]) => ({ hour, precipProb }));
}
test("the work window scores Monday as a noon pull-off and ignores rain outside 6 to 3", () => {
    const monday = scoreWorkWindow(strip([
        [5, 90],
        [6, 10],
        [7, 12],
        [8, 15],
        [9, 18],
        [10, 20],
        [11, 22],
        [12, 48],
        [13, 55],
        [14, 40],
        [15, 80],
        [17, 70],
    ]));
    assert.equal(monday.verdict, "partial");
    assert.equal(monday.windowMax, 55);
    assert.equal(monday.note, "Send crew, plan to pull off around 12 PM.");
    assert.equal(hourLabel(12), "12 PM");
    const overnight = scoreWorkWindow(strip([[5, 95], [6, 5], [9, 10], [14, 0], [15, 90], [17, 80]]));
    assert.equal(overnight.verdict, "go");
    assert.equal(overnight.note, "Dry through the work window.");
    const early = scoreWorkWindow(strip([[6, 70], [7, 20], [12, 10]]));
    assert.equal(early.note, "Rain likely from the start. Consider holding.");
    const mild = scoreWorkWindow(strip([[6, 30], [10, 35], [14, 28]]));
    assert.equal(mild.verdict, "partial");
    assert.equal(mild.note, "Low-end chance only. Watch the morning update.");
    const hold = scoreWorkWindow(strip([
        [6, 70],
        [7, 80],
        [8, 90],
        [9, 60],
        [10, 65],
        [11, 10],
    ]));
    assert.equal(hold.verdict, "nogo");
    assert.equal(hold.note, "Rain most of the window. Hold the crew.");
    assert.equal(scoreWorkWindow(null).note, "Timing not available");
    assert.equal(scoreWorkWindow(strip([[6, null], [12, null]])).verdict, null);
    const days = dailyOutlook([
        { label: "Fri", precip_prob: 80, short_forecast: "Rain", hours: [{ hour: 6, precip_prob: 5 }], qpf_in: 0 },
        { label: "Mon", precip_prob: 48, short_forecast: "Chance Light Rain", hours: null },
        {
            label: "Tue",
            precip_prob: 20,
            hours: [{ hour: 12, precip_prob: 50 }],
            qpf_in: 0.12,
        },
    ]);
    assert.equal(days[0]?.verdict, "go");
    assert.equal(days[0]?.qpfIn, 0);
    assert.equal(days[1]?.verdict, null);
    assert.equal(days[1]?.note, "Timing not available");
    assert.equal(defaultOutlookIndex(days), 2);
    assert.equal(days[2]?.note, "Send crew, plan to pull off around 12 PM.");
});
test("today uses the hours still ahead, and after 3 PM it is done", () => {
    const today = {
        hours: strip([
            [6, 80],
            [7, 80],
            [8, 80],
            [9, 80],
            [10, 80],
            [11, 10],
            [14, 10],
        ]),
    };
    const nine = new Date(2026, 10, 27, 9, 0, 0);
    const open = todayWindow(today, nine);
    assert.equal(open.kind, "open");
    if (open.kind === "open") {
        assert.equal(open.score.verdict, "partial");
        assert.equal(open.score.windowMax, 80);
        assert.equal(open.score.note, "Send crew, plan to pull off around 9 AM.");
    }
    const dropped = todayWindow({ hours: strip([[6, 90], [7, null]]) }, nine);
    assert.equal(dropped.kind, "open");
    if (dropped.kind === "open")
        assert.equal(dropped.score.verdict, null);
    assert.equal(todayWindow({ hours: null }, nine).kind, "open");
    const sixPm = new Date(2026, 10, 27, 18, 0, 0);
    assert.equal(todayWindow(today, sixPm).kind, "done");
    assert.equal(todayWindow(today, new Date(2026, 10, 27, 15, 0, 0)).kind, "done");
    const outlook = dailyOutlook([
        { label: "Fri", hours: today.hours.map((hour) => ({ hour: hour.hour, precip_prob: hour.precipProb })) },
        { label: "Sat", hours: [{ hour: 12, precip_prob: 50 }] },
    ]);
    assert.equal(defaultOutlookIndex(outlook, sixPm), 1);
    assert.equal(defaultOutlookIndex(outlook, nine), 0);
    assert.equal(TODAY_DONE_NOTE, "Work window is over.");
});
test("chip and banner colors clear 4.5:1", () => {
    for (const pair of Object.values(WEATHER_CHIP_COLORS)) {
        assert.ok(contrast(pair.color, pair.background) >= 4.5, `${pair.color} on ${pair.background}`);
    }
    assert.ok(contrast(RAIN_WATCH_BANNER_COLORS.color, RAIN_WATCH_BANNER_COLORS.background) >= 4.5);
    assert.ok(contrast(RAIN_WATCH_BANNER_COLORS.actionColor, RAIN_WATCH_BANNER_COLORS.actionBackground) >= 4.5);
});
