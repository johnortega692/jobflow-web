import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { corLogMoney, corLogShortDate, corLogStatusLabel, type CorRow } from "./corLog.js";
import { downloadPdfBytes } from "./pdfDownload.js";

const PAGE_W = 792;
const PAGE_H = 612;
const LEFT = 21.8;
const RIGHT = 770.2;
const BODY = 8;
const LINE = 12.8;
const ROW_PAD = 13;

const BLACK = rgb(0, 0, 0);
const WHITE = rgb(1, 1, 1);
const SHADOW = rgb(0.627, 0.627, 0.627);

type Col = {
  label: string[];
  width: number;
  align: "left" | "center" | "right";
};

/** Same columns as the printed CO log. Respond By, Linked CO, Cost, and Profit are omitted. */
const COLUMNS: Col[] = [
  { label: ["RFC #"], width: 79.4, align: "left" },
  { label: ["Description"], width: 256.6, align: "left" },
  { label: ["To Contact"], width: 91.5, align: "center" },
  { label: ["From Contact"], width: 91.4, align: "center" },
  { label: ["RFC", "Date"], width: 46, align: "center" },
  { label: ["Status"], width: 122, align: "center" },
  { label: ["CO Amount"], width: 57, align: "right" },
];

const AMOUNT_INDEX = 6;

export type CorLogPdfInput = {
  jobNumber: string;
  jobName: string;
  addressLine1: string;
  addressLine2: string;
  companyName: string;
  rows: CorRow[];
  printedOn?: Date;
};

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n/g, "\n").split("\n")) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let line = words[0]!;
    for (const word of words.slice(1)) {
      const next = `${line} ${word}`;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines.length ? lines : [""];
}

function drawCenter(page: PDFPage, text: string, x: number, width: number, y: number, font: PDFFont, size: number, color = BLACK) {
  const tw = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: x + Math.max(0, (width - tw) / 2), y, size, font, color });
}

/** Baseline that puts the full glyph, including descenders, in the vertical middle of a box. */
function centeredBaseline(boxY: number, boxH: number, font: PDFFont, size: number): number {
  const ascent = font.heightAtSize(size);
  const full = font.heightAtSize(size, { descender: true });
  return boxY + (boxH - full) / 2 + (full - ascent);
}

function drawRight(page: PDFPage, text: string, right: number, y: number, font: PDFFont, size: number, color = BLACK) {
  const tw = font.widthOfTextAtSize(text, size);
  page.drawText(text, { x: right - tw, y, size, font, color });
}

function stamp(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  let hours = date.getHours();
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  const second = String(date.getSeconds()).padStart(2, "0");
  return `${month}/${day}/${date.getFullYear()} ${hh}:${minute}:${second} ${suffix}`;
}

function jobTitle(jobNumber: string, jobName: string): string {
  return [jobNumber.trim(), jobName.trim()].filter(Boolean).join(" - ");
}

function columnX(index: number): number {
  let x = LEFT;
  for (let i = 0; i < index; i += 1) x += COLUMNS[i]!.width + 0.75;
  return x;
}

function amountRight(): number {
  return columnX(AMOUNT_INDEX) + COLUMNS[AMOUNT_INDEX]!.width - 4;
}

type PreparedRow = {
  cor: string;
  description: string[];
  date: string;
  status: string[];
  amount: string;
  height: number;
};

function prepareRows(rows: CorRow[], font: PDFFont): PreparedRow[] {
  const descWidth = COLUMNS[1]!.width - 6;
  const statusWidth = COLUMNS[5]!.width - 4;
  return rows.map((row) => {
    const description = wrapText(row.description, font, BODY, descWidth);
    const status = wrapText(corLogStatusLabel(row), font, BODY, statusWidth);
    const lines = Math.max(description.length, status.length, 1);
    return {
      cor: row.corNumber.replace(/^COR/, "RFC"),
      description,
      date: corLogShortDate(row.dateSent),
      status,
      amount: corLogMoney(row.amountRequested),
      height: ROW_PAD + lines * LINE,
    };
  });
}

function drawPageChrome(
  page: PDFPage,
  font: PDFFont,
  bold: PDFFont,
  input: CorLogPdfInput,
  pageNumber: number,
  pageCount: number,
): number {
  const printed = input.printedOn ?? new Date();
  page.drawText(stamp(printed), { x: LEFT, y: PAGE_H - 29.4, size: 8, font, color: BLACK });
  const company = input.companyName.trim();
  if (company) drawCenter(page, company, 0, PAGE_W, PAGE_H - 29.8, bold, 9);
  drawRight(page, `Page ${pageNumber} of ${pageCount}`, RIGHT, PAGE_H - 29.6, font, 8);

  const title = jobTitle(input.jobNumber, input.jobName);
  if (title) page.drawText(title, { x: LEFT, y: PAGE_H - 47.1, size: 10, font: bold, color: BLACK });
  const street = input.addressLine1.trim();
  const city = input.addressLine2.trim();
  if (street) page.drawText(street, { x: LEFT, y: PAGE_H - 58, size: 9, font, color: BLACK });
  if (city) page.drawText(city, { x: LEFT, y: PAGE_H - 80.6, size: 9, font, color: BLACK });

  const boxX = 604.5;
  const boxY = 549;
  const boxW = 166.5;
  const boxH = 19.5;
  page.drawRectangle({ x: boxX + 1.7, y: boxY - 1.5, width: boxW, height: boxH, color: SHADOW });
  page.drawRectangle({ x: boxX, y: boxY, width: boxW, height: boxH, color: WHITE, borderColor: BLACK, borderWidth: 0.75 });
  drawCenter(page, "RFC Log", boxX, boxW, centeredBaseline(boxY, boxH, bold, 16), bold, 16);

  page.drawLine({
    start: { x: LEFT, y: 519.8 },
    end: { x: RIGHT, y: 519.8 },
    thickness: 1.5,
    color: BLACK,
  });

  const headerBottom = 490.5;
  const headerH = 21.7;
  COLUMNS.forEach((col, index) => {
    const x = columnX(index);
    page.drawRectangle({ x, y: headerBottom, width: col.width, height: headerH, color: BLACK });
    const lines = col.label;
    lines.forEach((line, lineIndex) => {
      const y = headerBottom + 1.2 + (lines.length - 1 - lineIndex) * 10.5;
      drawCenter(page, line, x, col.width, y, bold, 8.5, WHITE);
    });
  });
  return headerBottom;
}

function drawRow(page: PDFPage, font: PDFFont, row: PreparedRow, top: number) {
  const baseline = top - 10;
  const textY = (line: number) => baseline - line * LINE;
  page.drawText(row.cor, { x: columnX(0) + 4, y: textY(0), size: BODY, font, color: BLACK });
  row.description.forEach((line, index) => {
    page.drawText(line, { x: columnX(1) + 3, y: textY(index), size: BODY, font, color: BLACK });
  });
  if (row.date) drawCenter(page, row.date, columnX(4), COLUMNS[4]!.width, textY(0), font, BODY);
  row.status.forEach((line, index) => {
    drawCenter(page, line, columnX(5), COLUMNS[5]!.width, textY(index), font, BODY);
  });
  if (row.amount) drawRight(page, row.amount, amountRight(), textY(0), font, BODY);
  const ruleY = top - row.height;
  page.drawLine({ start: { x: LEFT, y: ruleY }, end: { x: RIGHT, y: ruleY }, thickness: 0.75, color: BLACK });
}

function drawTotals(page: PDFPage, font: PDFFont, bold: PDFFont, total: string, ruleY: number) {
  const labelRight = columnX(AMOUNT_INDEX) - 6;
  const jobY = ruleY - 16;
  const grandY = jobY - 16.5;
  drawRight(page, "Job Totals:", labelRight, jobY, bold, 8.5);
  drawRight(page, total, amountRight(), jobY, font, BODY);
  page.drawLine({
    start: { x: columnX(AMOUNT_INDEX), y: jobY - 4 },
    end: { x: amountRight() + 2, y: jobY - 4 },
    thickness: 0.75,
    color: BLACK,
  });
  drawRight(page, "*** Grand Totals:", labelRight, grandY, bold, 8.5);
  drawRight(page, total, amountRight(), grandY, font, BODY);
}

export async function buildCorLogPdf(input: CorLogPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const prepared = prepareRows(input.rows, font);
  const amounts = input.rows.map((row) => row.amountRequested).filter((amount): amount is number => amount != null);
  const total = amounts.length ? corLogMoney(amounts.reduce((sum, amount) => sum + amount, 0)) : "";
  const bodyBottom = 84;

  const pageBreaks: number[] = [0];
  let y = 490.5;
  prepared.forEach((row, index) => {
    if (y - row.height < bodyBottom && index > pageBreaks[pageBreaks.length - 1]!) {
      pageBreaks.push(index);
      y = 490.5;
    }
    y -= row.height;
  });

  const pageCount = pageBreaks.length;
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    const page = doc.addPage([PAGE_W, PAGE_H]);
    let cursor = drawPageChrome(page, font, bold, input, pageIndex + 1, pageCount);
    const start = pageBreaks[pageIndex]!;
    const end = pageBreaks[pageIndex + 1] ?? prepared.length;
    for (let i = start; i < end; i += 1) {
      drawRow(page, font, prepared[i]!, cursor);
      cursor -= prepared[i]!.height;
    }
    if (pageIndex === pageCount - 1) drawTotals(page, font, bold, total || "0.00", cursor);
  }

  return doc.save();
}

function pdfFilename(jobNumber: string): string {
  const job = jobNumber.trim().replace(/[^\w.-]+/g, " ").trim() || "Job";
  return `${job} RFC log.pdf`;
}

export async function downloadCorLogPdf(input: CorLogPdfInput): Promise<void> {
  const bytes = await buildCorLogPdf(input);
  downloadPdfBytes(bytes, pdfFilename(input.jobNumber));
}
