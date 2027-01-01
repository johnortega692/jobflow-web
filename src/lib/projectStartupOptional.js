import { optionalStepLabel, PROJECT_STARTUP_OPTIONAL_STEPS, } from "../config/projectStartupOptionalSteps.js";
export function defaultStartupOptional() {
    return { enabled: [], custom: [], checked: {} };
}
export function parseStartupOptional(raw) {
    const base = defaultStartupOptional();
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return base;
    const o = raw;
    const catalogIds = new Set(PROJECT_STARTUP_OPTIONAL_STEPS.map((s) => s.id));
    const enabled = Array.isArray(o.enabled)
        ? o.enabled.filter((id) => typeof id === "string" && catalogIds.has(id))
        : [];
    const custom = [];
    if (Array.isArray(o.custom)) {
        for (const row of o.custom) {
            if (!row || typeof row !== "object")
                continue;
            const r = row;
            const id = typeof r.id === "string" ? r.id.trim() : "";
            const label = typeof r.label === "string" ? r.label.trim() : "";
            if (id && label)
                custom.push({ id, label });
        }
    }
    const checked = {};
    if (o.checked && typeof o.checked === "object" && !Array.isArray(o.checked)) {
        for (const [key, val] of Object.entries(o.checked)) {
            if (typeof val === "boolean")
                checked[key] = val;
        }
    }
    return { enabled, custom, checked };
}
export function activeOptionalSteps(state) {
    const rows = [];
    for (const id of state.enabled) {
        rows.push({ id, label: optionalStepLabel(id, state.custom) });
    }
    for (const row of state.custom) {
        rows.push({ id: row.id, label: row.label });
    }
    return rows;
}
export function optionalStartupProgress(state) {
    const steps = activeOptionalSteps(state);
    const done = steps.filter((s) => state.checked[s.id]).length;
    return { done, total: steps.length };
}
export function newCustomOptionalStepId(label) {
    const slug = label
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 32);
    return `custom_${slug || "task"}_${crypto.randomUUID().slice(0, 8)}`;
}
