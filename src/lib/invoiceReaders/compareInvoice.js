const NAME_STOP = new Set(["THE", "AND", "FOR", "WITH", "INCH", "EACH", "GALLON", "QUART", "PINT", "GAL", "PLAST", "PLASTIC", "SIDED", "SW"]);
function fold(value) {
    return value.toLowerCase().replace(/[\s-]+/g, "");
}
function normId(value) {
    return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}
function tokens(value) {
    const cleaned = value
        .toUpperCase()
        .replace(/½/g, ".5")
        .replace(/¼/g, ".25")
        .replace(/\b(SEMI[-\s]?GLOSS|S\/G|EGGSHELL|SATIN|PRIMER|GLOSS|FLAT|MATTE|VELVET|SG|EG|FL|GL|PR|SAT)\b/g, " ");
    const out = [];
    for (const token of cleaned.split(/[^A-Z0-9.]+/)) {
        if (token.length < 2 || NAME_STOP.has(token))
            continue;
        const gallons = token.match(/^(\d+)G(?:AL(?:LON)?)?$/);
        out.push(gallons ? `${gallons[1]}GAL` : token);
    }
    for (const match of cleaned.matchAll(/(\d+(?:\.\d+)?)\s*(?:"|''|IN(?:CH(?:ES)?)?)(?!\w)/g)) {
        const size = match[1]?.replace(".", "PT");
        if (size)
            out.push(`${size}IN`);
    }
    return out;
}
function idsMatch(lineId, itemId) {
    if (!lineId || !itemId || lineId.length < 3 || itemId.length < 3)
        return false;
    if (lineId === itemId)
        return true;
    const shorter = lineId.length <= itemId.length ? lineId : itemId;
    const longer = shorter === lineId ? itemId : lineId;
    return shorter.length >= 6 && longer.includes(shorter);
}
function jaccard(a, b) {
    if (a.length === 0 || b.length === 0)
        return 0;
    const right = new Set(b);
    let shared = 0;
    for (const token of new Set(a))
        if (right.has(token))
            shared += 1;
    const union = new Set([...a, ...b]).size;
    return union === 0 ? 0 : (shared / union) * 100;
}
function vendorKey(name) {
    return name.toLowerCase().replace(/[^a-z0-9]/g, "");
}
function inInvoiceCatalog(item, vendorName) {
    return linkableItem(item, vendorName);
}
function linkableItem(item, vendorName) {
    return item.vendorNames.length === 0 || vendorHit(item, vendorName);
}
function vendorHit(item, vendorName) {
    const want = vendorKey(vendorName);
    if (!want)
        return false;
    return item.vendorNames.some((name) => vendorKey(name) === want);
}
/** Catalog prices are per gallon. 1 gal always divides a paint line by 5. */
export function invoiceComparePrice(line, perGallon) {
    if (!perGallon || line.section !== "paint_product")
        return line.netPrice;
    return Math.round((line.netPrice / 5) * 100) / 100;
}
const STANDARD_SHEENS = ["Flat", "Eggshell", "Satin", "Semi-Gloss", "Gloss", "Primer"];
const SHEEN_ORDER = STANDARD_SHEENS.map((name) => name.toLowerCase().replace(/[\s-]+/g, ""));
function paintSheenNames(item, draft) {
    const seen = new Set();
    const names = [];
    for (const name of [...item.sheens, ...Object.keys(item.sheenCosts), ...Object.keys(draft?.sheenCosts ?? {})]) {
        const clean = name.trim();
        const key = fold(clean);
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        names.push(clean);
    }
    return names;
}
function sheenAmount(item, draft, sheen) {
    const raw = draft?.sheenCosts[sheen];
    if (draft && Object.keys(draft.sheenCosts).length > 0) {
        if (raw == null || !raw.trim())
            return null;
        const n = Number(raw);
        return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
    }
    const saved = item.sheenCosts[sheen];
    return saved == null || !Number.isFinite(saved) ? null : Math.round(saved * 100) / 100;
}
function sheenChoices(names, draft, item) {
    const amounts = names.map((name) => ({ name, price: sheenAmount(item, draft, name) }));
    const listed = amounts.filter((entry) => entry.price != null || SHEEN_ORDER.includes(fold(entry.name)));
    const options = listed.length > 0 ? listed : amounts;
    return options.sort((a, b) => {
        const aOrder = SHEEN_ORDER.indexOf(fold(a.name));
        const bOrder = SHEEN_ORDER.indexOf(fold(b.name));
        return (aOrder === -1 ? SHEEN_ORDER.length : aOrder) - (bOrder === -1 ? SHEEN_ORDER.length : bOrder) || a.name.localeCompare(b.name);
    });
}
/** The invoice does not choose a sheen. One sheen is used as-is. Several sheens wait for the user. */
export function invoicePaintTarget(item, draft, chosenSheen = null) {
    const names = paintSheenNames(item, draft);
    const available = names.length > 0 ? names : STANDARD_SHEENS;
    const only = available.length === 1 ? available[0] : null;
    const chosen = !only && chosenSheen ? available.find((name) => fold(name) === fold(chosenSheen)) ?? null : null;
    const sheen = only ?? chosen;
    return {
        sheen,
        catalogPrice: sheen ? sheenAmount(item, draft, sheen) : null,
        options: available.length > 1 ? sheenChoices(available, draft, item) : null,
    };
}
function draftPrice(item, draft) {
    const raw = draft?.unitCost ?? "";
    if (raw.trim()) {
        const n = Number(raw);
        return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
    }
    return item.unitCost;
}
function rank(line, item, vendorName) {
    if (item.section !== line.section)
        return 0;
    const lineIds = [normId(line.productId), normId(line.salesNumber)].filter((id) => id.length >= 3);
    const itemId = normId(item.productId);
    if (itemId && lineIds.some((id) => idsMatch(id, itemId)))
        return 100;
    const described = new Set(tokens(`${line.description} ${line.productId}`));
    if (itemId.length >= 3 && described.has(itemId.toUpperCase()))
        return 92;
    const lineFold = fold(line.description);
    let score = 0;
    for (const name of [item.name, item.nickname ?? "", ...(item.akas ?? [])]) {
        if (lineFold && fold(name) === lineFold)
            return 100;
        score = Math.max(score, jaccard(tokens(line.description), tokens(name)));
    }
    if (score > 0 && vendorHit(item, vendorName))
        score = Math.min(99, score + 12);
    return Math.min(score, 99);
}
export function compareInvoiceLines(lines, items, drafts, vendorName, forcedIds = {}, invoiceNo = "", gallonLines = {}, sheenChoices = {}) {
    return lines.map((line, index) => {
        if (line.catalogItem === false) {
            return { line, kind: "fee", item: null, suggestion: null, catalogPrice: null, sheenKey: null, sheenOptions: null, samePrice: false };
        }
        const key = invoiceLineKey(line, index, invoiceNo);
        const catalog = items.filter((item) => inInvoiceCatalog(item, vendorName));
        const forced = items.find((item) => item.id === forcedIds[key] && item.section === line.section && linkableItem(item, vendorName)) ?? null;
        const ranked = catalog
            .map((item) => ({ item, score: rank(line, item, vendorName) }))
            .filter((entry) => entry.score > 0)
            .sort((a, b) => b.score - a.score);
        const best = ranked[0] ?? null;
        const second = ranked[1]?.score ?? 0;
        let item = forced;
        let suggestion = null;
        if (!item && best) {
            const gap = best.score - second;
            if (best.score >= 85 || (best.score >= 62 && gap >= 15))
                item = best.item;
            else if (best.score >= 48 && gap >= 8)
                suggestion = best.item;
        }
        const paint = item && line.section === "paint_product" ? invoicePaintTarget(item, drafts[item.id], sheenChoices[key] ?? null) : null;
        const sheenKey = paint?.sheen ?? null;
        const sheenOptions = paint?.options ?? null;
        const catalogPrice = paint ? paint.catalogPrice : item ? draftPrice(item, drafts[item.id]) : null;
        const comparePrice = invoiceComparePrice(line, gallonLines[key] ?? false);
        const samePrice = item != null && catalogPrice != null && Math.round(catalogPrice * 100) === Math.round(comparePrice * 100);
        const kind = item ? "match" : suggestion ? "suggested" : "missing";
        return { line, kind, item, suggestion, catalogPrice, sheenKey, sheenOptions, samePrice };
    });
}
export function invoiceLinkChoices(items, vendorName, section, query) {
    const needle = query.trim().toLowerCase();
    if (needle.length < 2)
        return [];
    return items
        .filter((item) => item.section === section && linkableItem(item, vendorName))
        .filter((item) => `${item.name} ${(item.akas ?? []).join(" ")} ${item.productId} ${item.category}`.toLowerCase().includes(needle))
        .slice(0, 8);
}
export function invoiceLineKey(line, index, invoiceNo = "") {
    return `${invoiceNo}:${index}:${line.salesNumber}:${line.productId}`;
}
