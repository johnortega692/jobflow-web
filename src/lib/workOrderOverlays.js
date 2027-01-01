import { fontSizeForOverlay } from "./workOrderFonts";
import { formatMoney, parseMoney } from "./workOrderCalc";
export { overlayDisplayText } from "./workOrderOverlayLayout";
import { defaultTotalPositions, positionForTotalLabel, } from "./workOrderTotalPositions";
export const DEFAULT_TOTAL_POSITIONS = {
    "Material Total 1": { x: 400, y: 325 },
    "Material Total 2": { x: 400, y: 700 },
    "Labor Total": { x: 400, y: 670 },
    "Labor Total 2": { x: 400, y: 740 },
    "Grand Total": { x: 400, y: 730 },
};
export function newOverlayId() {
    return crypto.randomUUID();
}
export function sumOverlaySection(overlays, section) {
    return overlays
        .filter((o) => o.section === section)
        .reduce((sum, o) => sum + parseMoney(o.amount), 0);
}
/** Update Material/Labor/Grand total overlay amounts from line overlays. */
export function refreshTotalOverlayAmounts(overlays) {
    const materialSum = sumOverlaySection(overlays, "material");
    const laborSum = sumOverlaySection(overlays, "labor");
    const grand = Math.ceil(materialSum + laborSum);
    return overlays.map((o) => {
        if (o.section !== "total")
            return o;
        const key = o.label;
        if (key === "Material Total 1" || key === "Material Total 2") {
            return { ...o, amount: formatMoney(materialSum) };
        }
        if (key === "Labor Total" || key === "Labor Total 2") {
            return { ...o, amount: formatMoney(laborSum) };
        }
        if (key === "Grand Total") {
            return { ...o, amount: formatMoney(grand) };
        }
        return o;
    });
}
export function createDefaultTotalOverlays(fonts, positions = defaultTotalPositions()) {
    const keys = [
        "Material Total 1",
        "Material Total 2",
        "Labor Total",
        "Labor Total 2",
        "Grand Total",
    ];
    return keys.map((label) => {
        const pos = positionForTotalLabel(label, positions);
        return {
            id: newOverlayId(),
            section: "total",
            label,
            price: label,
            amount: formatMoney(0),
            hours: null,
            quantity: null,
            color: fonts.overlay_color,
            x: pos.x,
            y: pos.y,
            font_size: fontSizeForOverlay("total", label, fonts),
        };
    });
}
export function initializeTotalOverlays(overlays, fonts, positions = defaultTotalPositions()) {
    const withoutTotals = overlays.filter((o) => o.section !== "total");
    return refreshTotalOverlayAmounts([...withoutTotals, ...createDefaultTotalOverlays(fonts, positions)]);
}
/** Ensure all five total fields exist on the document using saved/default positions. */
export function ensureTotalOverlaysOnCanvas(overlays, fonts, positions = defaultTotalPositions()) {
    const hasTotals = overlays.some((o) => o.section === "total");
    if (!hasTotals) {
        return initializeTotalOverlays(overlays, fonts, positions);
    }
    return refreshTotalOverlayAmounts(overlays);
}
export function createMaterialOverlay(input) {
    const total = input.unitPrice * (input.quantity > 0 ? input.quantity : 1);
    const qtyStr = input.quantity === Math.floor(input.quantity) ? String(input.quantity) : String(input.quantity);
    return {
        id: newOverlayId(),
        section: "material",
        label: input.name,
        price: formatMoney(input.unitPrice),
        amount: formatMoney(total),
        hours: null,
        quantity: qtyStr,
        color: input.fonts.overlay_color,
        x: 50,
        y: 50 + input.yOffset,
        font_size: fontSizeForOverlay("material", input.name, input.fonts),
    };
}
export function createLaborOverlay(input) {
    const total = input.hours * input.rate;
    const hoursStr = input.hours === Math.floor(input.hours) ? `${input.hours}hrs` : `${input.hours}hrs`;
    return {
        id: newOverlayId(),
        section: "labor",
        label: input.name,
        price: formatMoney(input.rate),
        amount: formatMoney(total),
        hours: hoursStr,
        quantity: null,
        color: input.fonts.overlay_color,
        x: 50,
        y: 50 + input.yOffset,
        font_size: fontSizeForOverlay("labor", input.name, input.fonts),
    };
}
export function moveOverlay(overlays, id, x, y) {
    return overlays.map((o) => (o.id === id ? { ...o, x, y } : o));
}
export function removeOverlay(overlays, id) {
    return refreshTotalOverlayAmounts(overlays.filter((o) => o.id !== id));
}
export function addOverlays(overlays, added) {
    return refreshTotalOverlayAmounts([...overlays, ...added]);
}
