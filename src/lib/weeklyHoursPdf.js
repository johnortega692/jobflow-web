import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { buildWeeklyHoursGrid, formatWeeklyPrintQuantity, formatWeeklyPrintTotal, printDateLabel, printWeekDayIsos, PEOPLE_PRINT_KEY, printWeekLabel, weekdayShort, } from "./weeklyHoursPrint.ts";
/** 17 in × 11 in, landscape. PDF units are 72 points per inch. */
const PAGE_W = 17 * 72;
const PAGE_H = 11 * 72;
const MARGIN_X = 32;
const MARGIN_TOP = 20;
const MARGIN_BOTTOM = 22;
const NAME_W = 118;
const TOTAL_W = 34;
const PEOPLE_TOTAL_W = 72;
const TOTAL_ROW_H = 14;
const INK = rgb(0.12, 0.14, 0.18);
const MUTED = rgb(0.35, 0.38, 0.44);
const WHITE = rgb(1, 1, 1);
const HEADER = rgb(0.16, 0.2, 0.27);
const HEADER_WEEKEND = rgb(0.28, 0.31, 0.36);
const HEADER_HOLIDAY = rgb(0.45, 0.32, 0.18);
const HEADER_RAIN = rgb(0.18, 0.34, 0.52);
const HEADER_DELAY = rgb(0.4, 0.28, 0.42);
const LINE = rgb(0.78, 0.8, 0.84);
const LINE_STRONG = rgb(0.28, 0.32, 0.38);
const WEEKEND = rgb(0.94, 0.94, 0.95);
const HOLIDAY = rgb(1, 0.94, 0.86);
const RAIN = rgb(0.84, 0.91, 0.98);
const DELAY = rgb(0.94, 0.88, 0.96);
const FILLED = rgb(0.86, 0.92, 0.98);
const FILLED_WEEKEND = rgb(0.82, 0.86, 0.9);
const TOTAL_BG = rgb(0.93, 0.94, 0.96);
const EQUIPMENT = rgb(0.85, 0.93, 0.88);
const EQUIPMENT_ROW_H = 16;
const EQUIPMENT_HEAD_H = 16;
const EQUIPMENT_DAY_H = 12;
function pdfSafe(value) {
    return value.replace(/[^\x20-\x7E\u00B7\u00BC\u00BD\u00BE]/g, " ").replace(/\s+/g, " ").trim();
}
function truncate(text, font, size, maxWidth) {
    const clean = pdfSafe(text);
    if (font.widthOfTextAtSize(clean, size) <= maxWidth)
        return clean;
    let next = clean;
    while (next.length > 1 && font.widthOfTextAtSize(`${next}...`, size) > maxWidth)
        next = next.slice(0, -1);
    return `${next}...`;
}
function drawCentered(page, text, font, size, x, bottom, width, height, color = INK) {
    const clean = pdfSafe(text);
    if (!clean)
        return;
    let drawSize = size;
    const maxWidth = Math.max(4, width - 2);
    while (drawSize > 5.5 && font.widthOfTextAtSize(clean, drawSize) > maxWidth)
        drawSize -= 0.5;
    const textWidth = font.widthOfTextAtSize(clean, drawSize);
    page.drawText(clean, {
        x: x + Math.max(1, (width - textWidth) / 2),
        y: bottom + (height - drawSize) / 2 + 1,
        size: drawSize,
        font,
        color,
    });
}
function dateLabel(iso) {
    return printDateLabel(iso);
}
function formatPrintStamp(date) {
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const year = date.getFullYear();
    let hours = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const suffix = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${month}/${day}/${year} ${hours}:${minutes} ${suffix}`;
}
function logoFetchUrl(logoUrl) {
    const trimmed = logoUrl.trim();
    if (!trimmed || typeof window === "undefined")
        return trimmed;
    if (/^(https?:|data:|blob:)/i.test(trimmed))
        return trimmed;
    if (trimmed.startsWith("//"))
        return `${window.location.protocol}${trimmed}`;
    if (trimmed.startsWith("/"))
        return `${window.location.origin}${trimmed}`;
    return trimmed;
}
async function embedLogo(doc, logoUrl) {
    const url = logoFetchUrl(logoUrl);
    if (!url)
        return null;
    try {
        const response = await fetch(url);
        if (!response.ok)
            return null;
        const bytes = new Uint8Array(await response.arrayBuffer());
        const type = response.headers.get("content-type") ?? "";
        if (type.includes("png") || url.toLowerCase().includes(".png"))
            return await doc.embedPng(bytes);
        return await doc.embedJpg(bytes);
    }
    catch {
        return null;
    }
}
function jobLine(input) {
    const job = [input.jobNumber.trim(), input.jobName.trim()].filter(Boolean).join("  ");
    const contract = input.contractLabel.trim();
    return [job || "Labor projection", contract].filter(Boolean).join("  ·  ").replace(/·/g, "-");
}
function rangeLine(weekStarts, measure) {
    const measureText = measure === "hours" ? "Hours" : "";
    if (weekStarts.length === 0)
        return measureText;
    const first = weekStarts[0];
    const lastDays = printWeekDayIsos(weekStarts[weekStarts.length - 1]);
    const last = lastDays[6] ?? weekStarts[weekStarts.length - 1];
    const dates = `${dateLabel(first)} - ${dateLabel(last)}`;
    return measureText ? `${dates}    ${measureText}` : dates;
}
function columnPlan(layout, columnCount, available) {
    if (columnCount <= 0)
        return { perPage: 1, width: 28 };
    if (layout === "days") {
        const group = 7;
        const weeks = Math.ceil(columnCount / group);
        const minDay = 10;
        const maxDay = 16;
        const perPageWeeks = Math.max(1, Math.min(weeks, Math.floor(available / (minDay * group))));
        const width = Math.min(maxDay, available / (perPageWeeks * group));
        return { perPage: perPageWeeks * group, width };
    }
    const minWeek = 22;
    const maxWeek = 36;
    const perPage = Math.max(1, Math.min(columnCount, Math.floor(available / minWeek)));
    const width = Math.min(maxWeek, available / perPage);
    return { perPage, width };
}
function headerHeight(layout, colWidth) {
    if (layout !== "days")
        return 16;
    return colWidth < 14 ? 26 : 32;
}
function slicesFor(grid, perPage, rowsPerPage) {
    const colCount = Math.max(grid.columns.length, 1);
    const rowCount = Math.max(grid.rows.length, 1);
    const pages = [];
    for (let rowStart = 0; rowStart < rowCount; rowStart += rowsPerPage) {
        for (let colStart = 0; colStart < colCount; colStart += perPage) {
            pages.push({
                colStart,
                colCount: Math.min(perPage, grid.columns.length - colStart),
                rowStart,
                rowCount: Math.min(rowsPerPage, grid.rows.length - rowStart),
            });
        }
    }
    return pages.length > 0 ? pages : [{ colStart: 0, colCount: 0, rowStart: 0, rowCount: 0 }];
}
function totalWidth(measure) {
    return measure === "people" ? PEOPLE_TOTAL_W : TOTAL_W;
}
function dayHeaderColor(column) {
    if (column.holiday)
        return HEADER_HOLIDAY;
    if (column.rain)
        return HEADER_RAIN;
    if (column.delay)
        return HEADER_DELAY;
    if (column.weekend)
        return HEADER_WEEKEND;
    return HEADER;
}
function blockedDayFill(column) {
    if (column.dayIndex == null)
        return null;
    if (column.holiday)
        return HOLIDAY;
    if (column.rain)
        return RAIN;
    if (column.delay)
        return DELAY;
    return null;
}
function fillFor(column, value) {
    const blocked = blockedDayFill(column);
    if (blocked)
        return blocked;
    if (value > 0 && column.weekend)
        return FILLED_WEEKEND;
    if (value > 0)
        return FILLED;
    if (column.weekend)
        return WEEKEND;
    return null;
}
function quantityLabel(value) {
    if (!(value > 0))
        return "";
    const rounded = Math.round(value);
    return String(rounded);
}
function drawEquipment(page, input, grid, slice, font, bold, top, colWidth, totalW) {
    const rows = (input.equipment ?? []).filter((item) => item.name.trim());
    if (rows.length === 0 || top < MARGIN_BOTTOM + 40)
        return;
    const cols = grid.columns.slice(slice.colStart, slice.colStart + slice.colCount);
    const spans = [];
    let index = 0;
    while (index < cols.length) {
        const week = cols[index].weekStart;
        let end = index;
        while (end < cols.length && cols[end].weekStart === week)
            end += 1;
        spans.push({
            weekIndex: input.weekStarts.indexOf(week),
            x: MARGIN_X + NAME_W + index * colWidth,
            width: (end - index) * colWidth,
        });
        index = end;
    }
    const dayMode = grid.layout === "days";
    const dayH = dayMode ? EQUIPMENT_DAY_H : 0;
    const tableW = NAME_W + cols.length * colWidth + totalW;
    const totalX = MARGIN_X + NAME_W + cols.length * colWidth;
    page.drawText("Rental equipment", {
        x: MARGIN_X,
        y: top - 11,
        size: 10,
        font: bold,
        color: INK,
    });
    const headBottom = top - 16 - EQUIPMENT_HEAD_H - dayH;
    page.drawRectangle({
        x: MARGIN_X,
        y: headBottom,
        width: NAME_W,
        height: EQUIPMENT_HEAD_H + dayH,
        color: HEADER,
    });
    page.drawRectangle({
        x: totalX,
        y: headBottom,
        width: totalW,
        height: EQUIPMENT_HEAD_H + dayH,
        color: HEADER,
    });
    page.drawRectangle({
        x: MARGIN_X + NAME_W,
        y: headBottom + dayH,
        width: cols.length * colWidth,
        height: EQUIPMENT_HEAD_H,
        color: HEADER,
    });
    if (dayMode) {
        cols.forEach((column, columnIndex) => {
            const headerColor = dayHeaderColor(column);
            page.drawRectangle({
                x: MARGIN_X + NAME_W + columnIndex * colWidth,
                y: headBottom,
                width: colWidth,
                height: dayH,
                color: headerColor,
            });
        });
    }
    drawCentered(page, "Equipment", bold, 7, MARGIN_X, headBottom, NAME_W, EQUIPMENT_HEAD_H + dayH, WHITE);
    spans.forEach((span) => {
        const label = span.weekIndex >= 0 ? printWeekLabel(input.weekStarts[span.weekIndex] ?? "") : "";
        drawCentered(page, label, bold, 7, span.x, headBottom + dayH, span.width, EQUIPMENT_HEAD_H, WHITE);
    });
    if (dayMode) {
        cols.forEach((column, columnIndex) => {
            const x = MARGIN_X + NAME_W + columnIndex * colWidth;
            const day = column.dayIndex ?? 0;
            const iso = printWeekDayIsos(column.weekStart)[day] ?? "";
            const [, month, date] = iso.split("-");
            const when = month && date ? `${Number(month)}/${Number(date)}` : "";
            drawCentered(page, colWidth < 14 ? weekdayShort(day).slice(0, 1) : weekdayShort(day), bold, 6, x, headBottom + 5, colWidth, 7, WHITE);
            if (colWidth >= 14)
                drawCentered(page, when, font, 5.5, x, headBottom, colWidth, 6, WHITE);
        });
    }
    drawCentered(page, "Unit-weeks", bold, 6, totalX, headBottom, totalW, EQUIPMENT_HEAD_H + dayH, WHITE);
    rows.forEach((item, rowIndex) => {
        const bottom = headBottom - (rowIndex + 1) * EQUIPMENT_ROW_H;
        const cost = item.costLabel ? ` · ${item.costLabel}` : "";
        page.drawRectangle({
            x: MARGIN_X,
            y: bottom,
            width: tableW,
            height: EQUIPMENT_ROW_H,
            borderColor: LINE,
            borderWidth: 0.4,
        });
        page.drawText(truncate(`${item.name.trim()}${cost}`, font, 7, NAME_W - 6), {
            x: MARGIN_X + 3,
            y: bottom + 5,
            size: 7,
            font,
            color: INK,
        });
        let shown = 0;
        if (dayMode) {
            cols.forEach((column, columnIndex) => {
                const weekIndex = input.weekStarts.indexOf(column.weekStart);
                const day = column.dayIndex ?? 0;
                const label = weekIndex >= 0 ? item.dayLabels[weekIndex * 7 + day] ?? "" : "";
                const x = MARGIN_X + NAME_W + columnIndex * colWidth;
                const blocked = blockedDayFill(column);
                const fill = blocked ?? (label ? (column.weekend ? FILLED_WEEKEND : EQUIPMENT) : column.weekend ? WEEKEND : null);
                if (fill) {
                    page.drawRectangle({ x, y: bottom, width: colWidth, height: EQUIPMENT_ROW_H, color: fill });
                }
                page.drawRectangle({
                    x,
                    y: bottom,
                    width: colWidth,
                    height: EQUIPMENT_ROW_H,
                    borderColor: column.dayIndex === 0 ? LINE_STRONG : LINE,
                    borderWidth: 0.35,
                });
                drawCentered(page, label, font, 7, x, bottom, colWidth, EQUIPMENT_ROW_H);
            });
            spans.forEach((span) => {
                shown += span.weekIndex >= 0 ? item.quantities[span.weekIndex] ?? 0 : 0;
            });
        }
        else {
            spans.forEach((span) => {
                const quantity = span.weekIndex >= 0 ? item.quantities[span.weekIndex] ?? 0 : 0;
                const label = span.weekIndex >= 0 ? item.labels[span.weekIndex] ?? "" : "";
                shown += quantity;
                if (quantity > 0) {
                    page.drawRectangle({ x: span.x, y: bottom, width: span.width, height: EQUIPMENT_ROW_H, color: EQUIPMENT });
                }
                page.drawRectangle({
                    x: span.x,
                    y: bottom,
                    width: span.width,
                    height: EQUIPMENT_ROW_H,
                    borderColor: LINE,
                    borderWidth: 0.35,
                });
                drawCentered(page, label, font, 7, span.x, bottom, span.width, EQUIPMENT_ROW_H);
            });
        }
        page.drawRectangle({ x: totalX, y: bottom, width: totalW, height: EQUIPMENT_ROW_H, color: TOTAL_BG });
        drawCentered(page, quantityLabel(shown), bold, 7, totalX, bottom, totalW, EQUIPMENT_ROW_H);
    });
}
function drawTable(page, grid, slice, font, bold, top, colWidth, rowH, headH) {
    const cellSize = colWidth < 14 ? 6 : 7;
    const cols = grid.columns.slice(slice.colStart, slice.colStart + slice.colCount);
    const totalW = totalWidth(grid.measure);
    const tableW = NAME_W + cols.length * colWidth + totalW;
    const x0 = MARGIN_X;
    function rect(x, bottom, w, h, color) {
        page.drawRectangle({ x, y: bottom, width: w, height: h, color });
    }
    function border(x, bottom, w, h, color = LINE, width = 0.4) {
        page.drawRectangle({ x, y: bottom, width: w, height: h, borderColor: color, borderWidth: width });
    }
    const headBottom = top - headH;
    rect(x0, headBottom, tableW, headH, HEADER);
    drawCentered(page, "Cost code", bold, cellSize, x0, headBottom, NAME_W, headH, WHITE);
    if (grid.layout === "days") {
        const bandH = colWidth < 14 ? 11 : 13;
        const dayH = headH - bandH;
        let groupStart = 0;
        while (groupStart < cols.length) {
            const week = cols[groupStart].weekStart;
            let groupEnd = groupStart;
            while (groupEnd < cols.length && cols[groupEnd].weekStart === week)
                groupEnd += 1;
            const x = x0 + NAME_W + groupStart * colWidth;
            const w = (groupEnd - groupStart) * colWidth;
            rect(x, headBottom + dayH, w, bandH, HEADER);
            border(x, headBottom + dayH, w, bandH, LINE_STRONG, 0.8);
            drawCentered(page, truncate(printWeekLabel(week), bold, cellSize, Math.max(8, w - 2)), bold, cellSize, x, headBottom + dayH, w, bandH, WHITE);
            groupStart = groupEnd;
        }
        cols.forEach((column, index) => {
            const x = x0 + NAME_W + index * colWidth;
            const headerColor = dayHeaderColor(column);
            rect(x, headBottom, colWidth, dayH, headerColor);
            const day = column.dayIndex ?? 0;
            const [, month, date] = (printWeekDayIsos(column.weekStart)[day] ?? "").split("-");
            const dayLabel = colWidth < 14 ? weekdayShort(day).slice(0, 1) : weekdayShort(day);
            drawCentered(page, dayLabel, bold, cellSize, x, headBottom + (colWidth < 14 ? 0 : dayH * 0.35), colWidth, colWidth < 14 ? dayH : dayH * 0.65, WHITE);
            if (colWidth >= 14) {
                drawCentered(page, month && date ? `${Number(month)}/${Number(date)}` : "", font, 6, x, headBottom, colWidth, dayH * 0.5, WHITE);
            }
            border(x, headBottom, colWidth, dayH, column.dayIndex === 0 ? LINE_STRONG : LINE, column.dayIndex === 0 ? 0.9 : 0.4);
        });
    }
    else {
        cols.forEach((column, index) => {
            const x = x0 + NAME_W + index * colWidth;
            drawCentered(page, printWeekLabel(column.weekStart), bold, cellSize, x, headBottom, colWidth, headH, WHITE);
            border(x, headBottom, colWidth, headH, LINE, 0.4);
        });
    }
    const totalX = x0 + NAME_W + cols.length * colWidth;
    rect(totalX, headBottom, totalW, headH, HEADER);
    drawCentered(page, "Total", bold, cellSize, totalX, headBottom, totalW, headH, WHITE);
    border(x0, headBottom, NAME_W, headH, LINE_STRONG, 0.6);
    border(totalX, headBottom, totalW, headH, LINE_STRONG, 0.6);
    const rows = grid.rows.slice(slice.rowStart, slice.rowStart + slice.rowCount);
    const shownColumnTotal = (index) => rows.reduce((sum, row) => sum + (row.values[slice.colStart + index] ?? 0), 0);
    const shownGrand = rows.reduce((sum, row) => sum + row.total, 0);
    rows.forEach((row, rowIndex) => {
        const bottom = headBottom - (rowIndex + 1) * rowH;
        border(x0, bottom, NAME_W, rowH);
        page.drawText(truncate(row.label, font, cellSize, NAME_W - 6), {
            x: x0 + 3,
            y: bottom + Math.max(2, (rowH - cellSize) / 2),
            size: cellSize,
            font,
            color: INK,
        });
        cols.forEach((column, index) => {
            const value = row.values[slice.colStart + index] ?? 0;
            const x = x0 + NAME_W + index * colWidth;
            const fill = fillFor(column, value);
            if (fill)
                rect(x, bottom, colWidth, rowH, fill);
            border(x, bottom, colWidth, rowH, column.dayIndex === 0 ? LINE_STRONG : LINE, column.dayIndex === 0 ? 0.8 : 0.35);
            drawCentered(page, formatWeeklyPrintQuantity(value, grid.measure), font, cellSize, x, bottom, colWidth, rowH);
        });
        rect(totalX, bottom, totalW, rowH, TOTAL_BG);
        border(totalX, bottom, totalW, rowH, LINE_STRONG, 0.5);
        drawCentered(page, formatWeeklyPrintTotal(row.total, grid.measure), bold, cellSize, totalX, bottom, totalW, rowH);
    });
    const totalBottom = headBottom - rows.length * rowH - TOTAL_ROW_H;
    rect(x0, totalBottom, tableW, TOTAL_ROW_H, TOTAL_BG);
    border(x0, totalBottom, tableW, TOTAL_ROW_H, LINE_STRONG, 0.8);
    page.drawText("Total", { x: x0 + 3, y: totalBottom + 3, size: cellSize, font: bold, color: INK });
    cols.forEach((column, index) => {
        const value = shownColumnTotal(index);
        const x = x0 + NAME_W + index * colWidth;
        border(x, totalBottom, colWidth, TOTAL_ROW_H, column.dayIndex === 0 ? LINE_STRONG : LINE, column.dayIndex === 0 ? 0.8 : 0.35);
        drawCentered(page, formatWeeklyPrintQuantity(value, grid.measure), bold, cellSize, x, totalBottom, colWidth, TOTAL_ROW_H);
    });
    drawCentered(page, formatWeeklyPrintTotal(shownGrand, grid.measure), bold, cellSize, totalX, totalBottom, totalW, TOTAL_ROW_H);
    return totalBottom;
}
export async function buildWeeklyHoursPdf(input) {
    const grid = buildWeeklyHoursGrid({
        weekStarts: input.weekStarts,
        phases: input.phases,
        cells: input.cells,
        holidays: input.holidays,
        rainDays: input.rainDays,
        delayDays: input.delayDays,
        measure: input.measure,
        layout: input.layout,
    });
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);
    const printedAt = input.printedAt ?? new Date();
    const companyName = pdfSafe(input.companyName ?? "");
    const stamp = formatPrintStamp(printedAt);
    const logo = await embedLogo(doc, input.logoUrl ?? "");
    const logoScale = logo ? Math.min(140 / logo.width, 28 / logo.height, 1) : 0;
    const logoW = logo ? logo.width * logoScale : 0;
    const logoH = logo ? logo.height * logoScale : 0;
    const available = PAGE_W - MARGIN_X * 2 - NAME_W - totalWidth(grid.measure);
    const plan = columnPlan(grid.layout, grid.columns.length, available);
    const headH = headerHeight(grid.layout, plan.width);
    const titleBlock = grid.measure === "people" ? 52 : 40;
    const tableTop = PAGE_H - MARGIN_TOP - titleBlock;
    const equipmentCount = (input.equipment ?? []).filter((item) => item.name.trim()).length;
    const equipmentDayHead = input.layout === "days" && equipmentCount > 0 ? EQUIPMENT_DAY_H : 0;
    const equipmentBlock = equipmentCount > 0 ? 22 + EQUIPMENT_HEAD_H + equipmentDayHead + equipmentCount * EQUIPMENT_ROW_H : 0;
    const bodyHeight = tableTop - headH - TOTAL_ROW_H - (MARGIN_BOTTOM + 10) - equipmentBlock;
    const naturalRow = 13;
    const rowCount = Math.max(grid.rows.length, 1);
    const rowH = rowCount * naturalRow <= bodyHeight ? naturalRow : Math.max(11, bodyHeight / rowCount);
    const rowsPerPage = Math.max(1, Math.floor(bodyHeight / rowH));
    const pages = slicesFor(grid, plan.perPage, rowsPerPage);
    const layoutLabel = grid.layout === "days" ? "" : "Week totals";
    const title = grid.measure === "people" ? "Weekly Manpower" : "Weekly hours";
    const legendItems = [
        ["Holiday", HOLIDAY, HEADER_HOLIDAY, grid.columns.some((column) => column.holiday && column.dayIndex != null)],
        ["Rain", RAIN, HEADER_RAIN, grid.columns.some((column) => column.rain && column.dayIndex != null)],
        ["Delay", DELAY, HEADER_DELAY, grid.columns.some((column) => column.delay && column.dayIndex != null)],
    ].filter((item) => item[3]);
    pages.forEach((slice, index) => {
        const page = doc.addPage([PAGE_W, PAGE_H]);
        const logoBottom = logo ? PAGE_H - MARGIN_TOP - logoH : PAGE_H;
        const textWidth = (textY, size) => {
            const overlapsLogo = logo && textY + size > logoBottom;
            return PAGE_W - MARGIN_X * 2 - (overlapsLogo ? logoW + 10 : 0);
        };
        if (logo) {
            page.drawImage(logo, {
                x: PAGE_W - MARGIN_X - logoW,
                y: logoBottom,
                width: logoW,
                height: logoH,
            });
        }
        page.drawText(truncate(title, bold, 14, textWidth(PAGE_H - MARGIN_TOP - 12, 14)), {
            x: MARGIN_X,
            y: PAGE_H - MARGIN_TOP - 12,
            size: 14,
            font: bold,
            color: INK,
        });
        if (layoutLabel) {
            page.drawText(truncate(layoutLabel, font, 9, 220), {
                x: PAGE_W - MARGIN_X - font.widthOfTextAtSize(layoutLabel, 9),
                y: PAGE_H - MARGIN_TOP - 11,
                size: 9,
                font,
                color: MUTED,
            });
        }
        const jobY = PAGE_H - MARGIN_TOP - 26;
        const jobSize = 9;
        const jobText = truncate(jobLine(input), font, jobSize, textWidth(jobY, jobSize));
        const jobWidth = font.widthOfTextAtSize(jobText, jobSize);
        page.drawText(jobText, {
            x: MARGIN_X + (textWidth(jobY, jobSize) - jobWidth) / 2,
            y: jobY,
            size: jobSize,
            font,
            color: INK,
        });
        const legendSize = 8;
        const legendBox = 8;
        const legendGap = 10;
        const legendWidth = legendItems.reduce((sum, [label], index) => {
            const item = legendBox + 4 + font.widthOfTextAtSize(label, legendSize);
            return sum + item + (index > 0 ? legendGap : 0);
        }, 0);
        page.drawText(truncate(rangeLine(input.weekStarts, grid.measure), font, 8, PAGE_W - MARGIN_X * 2 - legendWidth - 12), {
            x: MARGIN_X,
            y: PAGE_H - MARGIN_TOP - 38,
            size: 8,
            font,
            color: MUTED,
        });
        if (grid.measure === "people") {
            page.drawText(truncate(PEOPLE_PRINT_KEY, font, 8, textWidth(PAGE_H - MARGIN_TOP - 48, 8)), {
                x: MARGIN_X,
                y: PAGE_H - MARGIN_TOP - 48,
                size: 8,
                font,
                color: MUTED,
            });
        }
        let legendX = PAGE_W - MARGIN_X - legendWidth;
        const legendY = PAGE_H - MARGIN_TOP - 39;
        for (const [label, fill, border] of legendItems) {
            page.drawRectangle({
                x: legendX,
                y: legendY,
                width: legendBox,
                height: legendBox,
                color: fill,
                borderColor: border,
                borderWidth: 0.75,
            });
            page.drawText(label, {
                x: legendX + legendBox + 4,
                y: legendY + 1,
                size: legendSize,
                font,
                color: INK,
            });
            legendX += legendBox + 4 + font.widthOfTextAtSize(label, legendSize) + legendGap;
        }
        if (grid.columns.length > 0 && grid.rows.length > 0) {
            const tableBottom = drawTable(page, grid, slice, font, bold, tableTop, plan.width, rowH, headH);
            drawEquipment(page, input, grid, slice, font, bold, tableBottom - 8, plan.width, totalWidth(grid.measure));
        }
        else {
            page.drawText("No weekly hours to print.", {
                x: MARGIN_X,
                y: tableTop - 16,
                size: 10,
                font,
                color: MUTED,
            });
        }
        const foot = MARGIN_BOTTOM - 12;
        const cols = grid.columns.slice(slice.colStart, slice.colStart + slice.colCount);
        const firstWeek = cols[0]?.weekStart;
        const lastWeek = cols[cols.length - 1]?.weekStart;
        const coversEveryColumn = slice.colStart === 0 && slice.colCount >= grid.columns.length;
        const notes = [];
        if (grid.seededMonday)
            notes.push("A week with no day plan prints its hours on Monday.");
        if (!coversEveryColumn && firstWeek && lastWeek) {
            notes.push(`Weeks of ${printWeekLabel(firstWeek)} through ${printWeekLabel(lastWeek)}. Total is every week.`);
        }
        else if (pages.length > 1 && firstWeek && lastWeek) {
            notes.push(`Weeks of ${printWeekLabel(firstWeek)} through ${printWeekLabel(lastWeek)}`);
        }
        const pageLabel = `${index + 1} of ${pages.length}`;
        const pageLabelW = font.widthOfTextAtSize(pageLabel, 8);
        const footerLeft = [companyName, stamp].filter(Boolean).join("  ·  ");
        const footLeft = notes.join("  ");
        if (footLeft) {
            page.drawText(truncate(footLeft, font, 7.5, PAGE_W - MARGIN_X * 2 - pageLabelW - 12), {
                x: MARGIN_X,
                y: foot + 10,
                size: 7.5,
                font,
                color: MUTED,
            });
        }
        if (footerLeft) {
            page.drawText(truncate(footerLeft, font, 8, PAGE_W - MARGIN_X * 2 - pageLabelW - 12), {
                x: MARGIN_X,
                y: foot,
                size: 8,
                font,
                color: MUTED,
            });
        }
        page.drawText(pageLabel, {
            x: PAGE_W - MARGIN_X - pageLabelW,
            y: foot,
            size: 8,
            font,
            color: MUTED,
        });
    });
    const documentTitle = pdfSafe([input.jobNumber, input.jobName, title].filter((part) => part.trim()).join(" - "));
    doc.setTitle(documentTitle || title);
    doc.setCreationDate(printedAt);
    doc.setModificationDate(printedAt);
    return doc.save();
}
