export const SHEET_LABEL_TEMPLATES = [
    {
        id: "avery-5163",
        name: "Avery 5163 / 8163 compatible",
        pageWidthIn: 8.5,
        pageHeightIn: 11,
        columns: 2,
        rows: 5,
        labelWidthIn: 4,
        labelHeightIn: 2,
        marginTopIn: 0.5,
        marginLeftIn: 0.15625,
        columnGapIn: 0.1875,
        rowGapIn: 0,
    },
];
export const DEFAULT_SHEET_LABEL_TEMPLATE = SHEET_LABEL_TEMPLATES[0];
/** 4" × 2" at 300 dpi. */
export const SHEET_LABEL_DPI = 300;
export const SHEET_LABEL_PX_W = 1200;
export const SHEET_LABEL_PX_H = 600;
/** Left column share of the sheet label. Divider sits on the column's right edge. */
export const SHEET_LABEL_COLUMN_RATIO = 0.26;
export const SHEET_LABEL_COLUMN_PAD = 15;
/** Space between a rule and the type beside it, at 300 dpi. */
export const SHEET_LABEL_RULE_PAD = 28;
export function sheetLabelTemplateById(id) {
    return SHEET_LABEL_TEMPLATES.find((template) => template.id === id) ?? DEFAULT_SHEET_LABEL_TEMPLATE;
}
export function sheetSlotsPerPage(template) {
    return template.columns * template.rows;
}
/** Pages of slots. Spots before `startAt` (1-based) on the first page are used blanks. Later pages start at spot 1. */
export function layoutSheetPages(template, labelCount, startAt) {
    const per = sheetSlotsPerPage(template);
    const start = Math.min(per, Math.max(1, Math.floor(startAt) || 1));
    const pages = [];
    let labelIndex = 0;
    let page = 0;
    while (labelIndex < labelCount || page === 0) {
        const slots = [];
        for (let index = 0; index < per; index++) {
            const col = index % template.columns;
            const row = Math.floor(index / template.columns);
            const xIn = template.marginLeftIn + col * (template.labelWidthIn + template.columnGapIn);
            const yIn = template.marginTopIn + row * (template.labelHeightIn + template.rowGapIn);
            const skip = page === 0 && index < start - 1;
            let kind = "empty";
            let assigned;
            if (skip)
                kind = "used";
            else if (labelIndex < labelCount) {
                kind = "label";
                assigned = labelIndex;
                labelIndex += 1;
            }
            slots.push({ index, xIn, yIn, kind, labelIndex: assigned });
        }
        pages.push(slots);
        page += 1;
        if (labelCount === 0)
            break;
    }
    return pages;
}
