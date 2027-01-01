/** Stretched-fabric track product catalog (from desktop json/track_data.json). */
const USAGE_STORAGE_KEY = "jobflow_track_usage";
let catalogCache = null;
let defaultUsageCache = null;
async function fetchJson(path) {
    const res = await fetch(path);
    if (!res.ok)
        throw new Error(`Failed to load ${path}`);
    return res.json();
}
export async function loadTrackCatalog() {
    if (catalogCache)
        return catalogCache;
    catalogCache = await fetchJson("/json/track_data.json");
    return catalogCache;
}
export async function loadDefaultTrackUsage() {
    if (defaultUsageCache)
        return defaultUsageCache;
    defaultUsageCache = await fetchJson("/json/track_usage.json");
    return defaultUsageCache;
}
export function clearTrackCatalogCache() {
    catalogCache = null;
    defaultUsageCache = null;
}
function readLocalUsage() {
    try {
        const raw = localStorage.getItem(USAGE_STORAGE_KEY);
        if (!raw)
            return {};
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
            return {};
        const out = {};
        for (const [k, v] of Object.entries(parsed)) {
            if (typeof v === "number")
                out[k] = v;
        }
        return out;
    }
    catch {
        return {};
    }
}
function writeLocalUsage(usage) {
    try {
        localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(usage));
    }
    catch {
        /* ignore quota errors */
    }
}
export async function loadTrackUsage() {
    const [defaults, local] = await Promise.all([loadDefaultTrackUsage(), Promise.resolve(readLocalUsage())]);
    return { ...defaults, ...local };
}
export function trackUsageCount(usage, product) {
    const clean = stripProductPrefix(product);
    return usage[clean] ?? usage[product] ?? 0;
}
export function incrementTrackUsage(product) {
    const clean = stripProductPrefix(product);
    const usage = readLocalUsage();
    usage[clean] = (usage[clean] ?? 0) + 1;
    writeLocalUsage(usage);
}
export function stripProductPrefix(display) {
    if (display.startsWith("★ "))
        return display.slice(2);
    if (display.startsWith("• "))
        return display.slice(2);
    return display;
}
export function formatProductWithUsage(product, count) {
    if (count >= 5)
        return `★ ${product}`;
    if (count >= 3)
        return `• ${product}`;
    return product;
}
export function trackProductsForType(catalog, type, usage) {
    const typeLower = type.trim().toLowerCase();
    if (!typeLower)
        return [];
    const options = [];
    for (const matCode of Object.keys(catalog).sort()) {
        const entry = catalog[matCode];
        if ((entry.category ?? "").toLowerCase() !== typeLower)
            continue;
        for (const product of entry.products) {
            const count = trackUsageCount(usage, product);
            options.push({
                product,
                display: formatProductWithUsage(product, count),
                matCode,
            });
        }
    }
    options.sort((a, b) => {
        const countDiff = trackUsageCount(usage, b.product) - trackUsageCount(usage, a.product);
        if (countDiff !== 0)
            return countDiff;
        return a.product.localeCompare(b.product);
    });
    return options;
}
export function findMatCodeForProduct(catalog, product) {
    const clean = stripProductPrefix(product);
    for (const [matCode, entry] of Object.entries(catalog)) {
        if (entry.products.includes(clean))
            return matCode;
    }
    return "";
}
export function matCodeDisplay(matCode, catalog) {
    if (!matCode)
        return "";
    const category = catalog[matCode]?.category ?? "unknown";
    return `${matCode} (${category.toUpperCase()})`;
}
