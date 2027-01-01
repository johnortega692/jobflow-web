import assert from "node:assert/strict";
import test from "node:test";
import { defaultJobInfo } from "../types/jobInfo.ts";
import { buildRainTomorrowHtml, buildRainTomorrowMail } from "./rainTomorrowEmail.ts";
const TODAY = new Date(2026, 10, 23, 12, 0, 0);
const NOW = TODAY.getTime();
function project(patch) {
    const info = defaultJobInfo();
    if (patch.pm) {
        info.icbi_pm = patch.pm[0];
        info.icbi_pm_email = patch.pm[1];
    }
    if (patch.super) {
        info.field_request_super = patch.super[0];
        info.icbi_super_email = patch.super[1];
    }
    if (patch.foreman) {
        info.icbi_foreman = patch.foreman[0];
        info.icbi_foreman_email = patch.foreman[1];
    }
    return {
        id: patch.id,
        job_number: patch.jobNumber ?? patch.id,
        job_name: patch.jobName ?? "Job",
        is_exterior: patch.exterior !== false,
        exterior_start: null,
        exterior_end: patch.exteriorEnd ?? null,
        jobInfo: info,
    };
}
function weather(percent, fetchedAt = new Date(NOW - 20 * 60 * 1000).toISOString()) {
    const wet = percent >= 40;
    return {
        fetchedAt,
        daily: [
            { label: "Mon", precip_prob: 10, short_forecast: "Sunny" },
            {
                label: "Tue",
                precip_prob: percent,
                short_forecast: wet ? "Light Rain Likely" : "Cloudy",
                hi: wet ? 56 : 60,
                lo: wet ? 42 : 48,
                qpf_in: wet ? 0.03 : 0,
                hours: Array.from({ length: 13 }, (_, index) => {
                    const hour = index + 5;
                    return { hour, precip_prob: wet && hour >= 10 && hour <= 14 ? 59 : 9 };
                }),
            },
        ],
    };
}
test("rain tomorrow goes only to the assigned crew on exterior jobs", () => {
    const wet = project({
        id: "wet",
        jobNumber: "200",
        jobName: "Exterior walls",
        pm: ["Pat", "pat@example.com"],
        super: ["Sam", "sam@example.com"],
        foreman: ["Fran", "fran@example.com"],
    });
    const shared = project({
        id: "shared",
        jobNumber: "150",
        jobName: "Canopy",
        super: ["Sam", "sam@example.com"],
        foreman: ["Sam", "sam@example.com"],
    });
    const dry = project({
        id: "dry",
        pm: ["Pat", "pat@example.com"],
    });
    const interior = project({
        id: "inside",
        exterior: false,
        pm: ["Pat", "pat@example.com"],
    });
    const finishedWindow = project({
        id: "done-window",
        exteriorEnd: "2026-11-23",
        pm: ["Pat", "pat@example.com"],
    });
    const nobody = project({ id: "nobody", jobNumber: "300" });
    const mail = buildRainTomorrowMail([wet, shared, dry, interior, finishedWindow, nobody], new Map([
        ["wet", weather(70)],
        ["shared", weather(55)],
        ["dry", weather(10)],
        ["inside", weather(90)],
        ["done-window", weather(80)],
        ["nobody", weather(60)],
    ]), TODAY, NOW);
    assert.equal(mail.wetJobs, 3);
    assert.equal(mail.jobsWithoutCrew, 1);
    assert.deepEqual(mail.recipients.map((person) => ({
        email: person.email,
        jobs: person.alerts.map((alert) => alert.jobNumber),
    })), [
        { email: "fran@example.com", jobs: ["200"] },
        { email: "pat@example.com", jobs: ["200"] },
        { email: "sam@example.com", jobs: ["150", "200"] },
    ]);
    const walls = mail.recipients[2]?.alerts[1];
    assert.equal(walls?.percent, 70);
    assert.equal(walls?.forecast, "Light Rain Likely");
    assert.equal(walls?.note, "Send crew, plan to pull off around 10 AM.");
    assert.equal(walls?.firstRainHour, 10);
    assert.equal(walls?.verdict, "partial");
    const html = buildRainTomorrowHtml("Sam", walls ? [walls] : [], "JobFlow", new Date(2026, 10, 24, 12));
    assert.equal(walls?.windowMax, 59);
    assert.match(html, /59%/);
    assert.match(html, /Partial/);
    assert.match(html, /Send crew, plan to pull off around 10 AM/);
    assert.match(html, /First 40%\+ at 10 AM/);
    assert.match(html, /10a/);
    assert.match(html, /0\.03/);
});
test("a dry work window stays out even when the daily chance is high", () => {
    const job = project({
        id: "dry-window",
        pm: ["Pat", "pat@example.com"],
    });
    const mail = buildRainTomorrowMail([job], new Map([
        [
            "dry-window",
            {
                fetchedAt: new Date(NOW - 20 * 60 * 1000).toISOString(),
                daily: [
                    { label: "Mon", precip_prob: 10, short_forecast: "Sunny" },
                    {
                        label: "Tue",
                        precip_prob: 65,
                        short_forecast: "Sunny",
                        hi: 65,
                        lo: 42,
                        qpf_in: 0,
                        hours: Array.from({ length: 13 }, (_, index) => ({ hour: index + 5, precip_prob: 0 })),
                    },
                ],
            },
        ],
    ]), TODAY, NOW);
    assert.equal(mail.wetJobs, 0);
    assert.equal(mail.recipients.length, 0);
});
test("a stale forecast does not send a rain mail", () => {
    const job = project({
        id: "stale",
        pm: ["Pat", "pat@example.com"],
    });
    const mail = buildRainTomorrowMail([job], new Map([["stale", weather(80, new Date(NOW - 4 * 60 * 60 * 1000).toISOString())]]), TODAY, NOW);
    assert.equal(mail.wetJobs, 0);
    assert.equal(mail.recipients.length, 0);
});
