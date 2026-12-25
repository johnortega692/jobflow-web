import { PDFDocument, PDFImage, PDFPage, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import {
  normalizeLogoUrl,
  submittalFooterCompanyLines,
  submittalFooterSignerLines,
  type PrintBranding,
} from "./printCore";
import { fetchLetterheadLogoBytes } from "./letterheadLogo";

export const LETTER_WIDTH = 612;
export const LETTER_HEIGHT = 792;
export const PDF_MARGIN_X = 39;
export const PDF_MARGIN_TOP = 25;
export const PDF_MARGIN_BOTTOM = 36;
/** @deprecated Use PDF_MARGIN_TOP / PDF_MARGIN_BOTTOM */
export const PDF_MARGIN_Y = PDF_MARGIN_BOTTOM;

const HEADER_BG = rgb(0.2, 0.2, 0.2);
const ROW_ALT = rgb(0.98, 0.98, 0.98);
const BORDER = rgb(0.85, 0.85, 0.85);
const TEXT = rgb(0, 0, 0);
const MUTED = rgb(0.35, 0.35, 0.35);

export function truncate(text: string, font: PDFFont, size: number, maxWidth: number): string {
  const value = text.replace(/\s+/g, " ").trim();
  if (!value) return "";
  if (font.widthOfTextAtSize(value, size) <= maxWidth) return value;
  let s = value;
  while (s.length > 1 && font.widthOfTextAtSize(`${s}…`, size) > maxWidth) s = s.slice(0, -1);
  return `${s}…`;
}

export function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];
  const out: string[] = [];
  for (const paragraph of normalized.split("\n")) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push("");
      continue;
    }
    let line = words[0]!;
    for (let i = 1; i < words.length; i += 1) {
      const next = `${line} ${words[i]!}`;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) line = next;
      else {
        out.push(line);
        line = words[i]!;
      }
    }
    out.push(line);
  }
  return out;
}

/** Wrap, then hard-break any token that is still wider than the cell. */
function wrapCellLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const wrapped = wrapLines(text, font, size, maxWidth);
  const lines: string[] = [];
  for (const line of wrapped.length ? wrapped : [""]) {
    if (!line || font.widthOfTextAtSize(line, size) <= maxWidth) {
      lines.push(line);
      continue;
    }
    let rest = line;
    while (rest) {
      let end = rest.length;
      while (end > 1 && font.widthOfTextAtSize(rest.slice(0, end), size) > maxWidth) end -= 1;
      lines.push(rest.slice(0, end));
      rest = rest.slice(end);
    }
  }
  return lines.length ? lines : [""];
}

export async function embedLogoImage(doc: PDFDocument, logoUrl: string): Promise<PDFImage | null> {
  const url = normalizeLogoUrl(logoUrl.trim());
  if (!url) return null;
  try {
    const loaded = await fetchLetterheadLogoBytes(url);
    if (!loaded) return null;
    const type = loaded.type;
    if (type.includes("png") || url.toLowerCase().includes(".png")) return doc.embedPng(loaded.bytes);
    return doc.embedJpg(loaded.bytes);
  } catch {
    return null;
  }
}

export function drawCheckbox(page: PDFPage, x: number, baselineY: number, size: number, checked: boolean): void {
  page.drawRectangle({
    x,
    y: baselineY - 1,
    width: size,
    height: size,
    borderColor: TEXT,
    borderWidth: 0.75,
  });
  if (!checked) return;
  drawPdfCheckmark(page, x, baselineY, size, TEXT);
}

function drawPdfCheckmark(page: PDFPage, x: number, baselineY: number, size: number, color: ReturnType<typeof rgb>) {
  const footY = baselineY + 1;
  page.drawLine({
    start: { x, y: footY },
    end: { x: x + size * 0.38, y: footY - size * 0.38 },
    thickness: 1.1,
    color,
  });
  page.drawLine({
    start: { x: x + size * 0.38, y: footY - size * 0.38 },
    end: { x: x + size, y: footY + size * 0.45 },
    thickness: 1.1,
    color,
  });
}

export function drawWrappedText(
  page: PDFPage,
  text: string,
  x: number,
  topY: number,
  maxWidth: number,
  font: PDFFont,
  size: number,
  lineHeight = size + 3,
): number {
  let y = topY;
  for (const line of wrapLines(text, font, size, maxWidth)) {
    if (line) page.drawText(line, { x, y: y - size, size, font, color: TEXT });
    y -= lineHeight;
  }
  return y;
}

export function drawCenteredText(
  page: PDFPage,
  text: string,
  centerX: number,
  y: number,
  font: PDFFont,
  size: number,
  color = TEXT,
): void {
  const value = text.trim();
  if (!value) return;
  const width = font.widthOfTextAtSize(value, size);
  page.drawText(value, { x: centerX - width / 2, y, size, font, color });
}

export function drawRightAlignedText(
  page: PDFPage,
  text: string,
  rightX: number,
  y: number,
  font: PDFFont,
  size: number,
  color = TEXT,
): void {
  const value = text.trim();
  if (!value) return;
  const width = font.widthOfTextAtSize(value, size);
  page.drawText(value, { x: rightX - width, y, size, font, color });
}

export function measureBrandingSignatureFooterHeight(branding: PrintBranding): number {
  const leftCount = submittalFooterSignerLines(branding).length;
  const rightCount = submittalFooterCompanyLines(branding).length;
  const rowCount = Math.max(leftCount, rightCount, 1);
  return PDF_MARGIN_BOTTOM + 14 + 10 + rowCount * 13 + 4;
}

export function drawBrandingSignatureFooter(
  page: PDFPage,
  pageWidth: number,
  font: PDFFont,
  bold: PDFFont,
  branding: PrintBranding,
): void {
  const rightX = pageWidth - PDF_MARGIN_X;
  const leftLines = submittalFooterSignerLines(branding);
  const rightLines = submittalFooterCompanyLines(branding);
  if (!leftLines.length && !rightLines.length) return;

  const signerSize = 10.5;
  const companySize = 9;
  const lineHeight = 13;
  const padAfterRule = 10;
  const rowCount = Math.max(leftLines.length, rightLines.length, 1);
  const ruleY = PDF_MARGIN_BOTTOM + rowCount * lineHeight + padAfterRule;

  page.drawLine({
    start: { x: PDF_MARGIN_X, y: ruleY },
    end: { x: rightX, y: ruleY },
    thickness: 0.75,
    color: TEXT,
  });

  const firstBaseline = ruleY - padAfterRule - signerSize * 0.85;
  const rightOffset = Math.max(0, leftLines.length - rightLines.length);

  leftLines.forEach((line, index) => {
    page.drawText(line, {
      x: PDF_MARGIN_X,
      y: firstBaseline - index * lineHeight,
      size: signerSize,
      font: index === 0 ? bold : font,
      color: TEXT,
    });
  });

  rightLines.forEach((line, index) => {
    drawRightAlignedText(
      page,
      line,
      rightX,
      firstBaseline - (index + rightOffset) * lineHeight,
      font,
      companySize,
      MUTED,
    );
  });
}

export type PdfTableState = {
  doc: PDFDocument;
  page: PDFPage;
  y: number;
  font: PDFFont;
  bold: PDFFont;
};

export type PdfTableAlign = "left" | "right" | "center";

export type PdfTableDrawOptions = {
  aligns?: PdfTableAlign[];
  /** `grid` = cell boxes (default). `rows` = header block + horizontal rules only. */
  borders?: "grid" | "rows";
  /** Vertical padding inside body rows (points). Default 3; use ~9 for document-style tables. */
  padY?: number;
  /** Vertical padding inside header row; defaults to `padY` (use a smaller value for a shorter header). */
  headerPadY?: number;
  /** Top margin when starting a continuation page. Defaults to `PDF_MARGIN_TOP`. */
  marginTop?: number;
  /** Extra left inset, in points, for each body row. */
  rowPadLeft?: number[];
  /** Column indexes whose body text wraps onto extra lines instead of being cut off. */
  wrapColumns?: number[];
  /** Optional note drawn under each body row, aligned to the Color column when that header exists. */
  rowNotes?: string[];
};

/** Min points for an auto-sized column — keeps a short header from collapsing too narrow. */
const AUTO_COL_MIN_WIDTH = 34;
/** Min points for a pinned row-number ("#") column — tighter, since it never holds more than a couple digits. */
const AUTO_INDEX_COL_MIN_WIDTH = 20;

/** Content-driven column widths: each column sized to its widest header/cell, then scaled to fill `usable`. */
function autoColWidths(
  columns: string[],
  rows: string[][],
  font: PDFFont,
  bold: PDFFont,
  fontSize: number,
  usable: number,
): number[] {
  const measure = (text: string, useFont: PDFFont) =>
    useFont.widthOfTextAtSize(text.replace(/\s+/g, " ").trim(), fontSize);
  // Row-number columns stay pinned to their (tightly floored) natural width instead
  // of stretching to soak up leftover page width the way content columns do.
  const pinned = columns.map((col) => col.trim() === "#");
  const natural = columns.map((col, i) => {
    let w = measure(col, bold);
    for (const row of rows) w = Math.max(w, measure(row[i] ?? "", font));
    return Math.max(w + 8, pinned[i] ? AUTO_INDEX_COL_MIN_WIDTH : AUTO_COL_MIN_WIDTH);
  });

  const pinnedWidth = natural.reduce((sum, w, i) => sum + (pinned[i] ? w : 0), 0);
  const flexTotal = natural.reduce((sum, w, i) => sum + (pinned[i] ? 0 : w), 0);
  const flexUsable = Math.max(0, usable - pinnedWidth);
  const flexScale = flexTotal > 0 ? flexUsable / flexTotal : 1;

  return natural.map((w, i) => (pinned[i] ? w : w * flexScale));
}

export function drawDataTable(
  state: PdfTableState,
  margin: number,
  columns: string[],
  colWeights: number[] | "auto",
  rows: string[][],
  fontSize = 9,
  /** Min y reserved for footers; defaults to `margin`. */
  contentBottom = margin,
  options: PdfTableDrawOptions = {},
): PdfTableState {
  const borders = options.borders ?? "grid";
  const aligns = options.aligns ?? [];
  const padY = options.padY ?? (borders === "rows" ? 9 : 3);
  const headerPadY = options.headerPadY ?? padY;
  const pageTop = options.marginTop ?? PDF_MARGIN_TOP;
  const rowHeight = fontSize + padY * 2;
  const headerHeight = fontSize + headerPadY * 2;
  let { doc, page, y, font, bold } = state;
  const pageWidth = page.getWidth();
  const usable = pageWidth - margin * 2;
  const colWidths =
    colWeights === "auto"
      ? autoColWidths(columns, rows, font, bold, fontSize, usable)
      : colWeights.map((w) => (usable * w) / colWeights.reduce((a, b) => a + b, 0));

  function newPageIfNeeded(need: number) {
    if (y - need >= contentBottom) return;
    page = doc.addPage([page.getWidth(), page.getHeight()]);
    y = page.getHeight() - pageTop;
  }

  function cellTextX(
    text: string,
    colIndex: number,
    colX: number,
    colW: number,
    useFont: typeof font,
  ): number {
    const align = aligns[colIndex] ?? "left";
    const maxW = colW - 8;
    const drawn = truncate(text, useFont, fontSize, maxW);
    const tw = useFont.widthOfTextAtSize(drawn, fontSize);
    if (align === "right") return colX + colW - 4 - tw;
    if (align === "center") return colX + (colW - tw) / 2;
    return colX + 4;
  }

  function drawHeader() {
    newPageIfNeeded(headerHeight);
    if (borders === "rows") {
      page.drawRectangle({
        x: margin,
        y: y - headerHeight,
        width: usable,
        height: headerHeight,
        color: HEADER_BG,
      });
      let x = margin;
      columns.forEach((col, i) => {
        const label = truncate(col, bold, fontSize, colWidths[i]! - 8);
        page.drawText(label, {
          x: cellTextX(col, i, x, colWidths[i]!, bold),
          y: y - headerHeight + headerPadY,
          size: fontSize,
          font: bold,
          color: rgb(1, 1, 1),
        });
        x += colWidths[i]!;
      });
    } else {
      let x = margin;
      columns.forEach((col, i) => {
        page.drawRectangle({
          x,
          y: y - headerHeight,
          width: colWidths[i]!,
          height: headerHeight,
          color: HEADER_BG,
        });
        page.drawText(truncate(col, bold, fontSize, colWidths[i]! - 8), {
          x: x + 4,
          y: y - headerHeight + headerPadY,
          size: fontSize,
          font: bold,
          color: rgb(1, 1, 1),
        });
        x += colWidths[i]!;
      });
    }
    y -= headerHeight;
  }

  drawHeader();

  const wrapColumns = new Set(options.wrapColumns ?? []);
  const lineGap = fontSize + 2;

  rows.forEach((row, ri) => {
    const extra = options.rowPadLeft?.[ri] ?? 0;
    const cellLines = row.map((cell, ci) => {
      const maxW = Math.max(8, colWidths[ci]! - 8 - (ci === 0 ? 0 : extra));
      if (!wrapColumns.has(ci)) return [truncate(cell, font, fontSize, maxW)];
      return wrapCellLines(cell, font, fontSize, maxW);
    });
    const lineCount = Math.max(1, ...cellLines.map((lines) => lines.length));
    const thisRowHeight = lineCount === 1 ? rowHeight : lineCount * lineGap + padY * 2;
    const note = (options.rowNotes?.[ri] ?? "").replace(/\s+/g, " ").trim();
    const noteSize = Math.max(8, fontSize - 1);
    const noteLines = note ? wrapLines(note, font, noteSize, Math.max(40, usable - 16)) : [];
    const noteGap = noteSize + 2;
    const noteHeight = noteLines.length ? noteLines.length * noteGap + padY * 2 : 0;
    newPageIfNeeded(thisRowHeight + noteHeight);
    if (ri % 2 === 1) {
      page.drawRectangle({ x: margin, y: y - thisRowHeight, width: usable, height: thisRowHeight, color: ROW_ALT });
    }
    let x = margin;
    row.forEach((_cell, ci) => {
      if (borders === "grid") {
        page.drawRectangle({
          x,
          y: y - thisRowHeight,
          width: colWidths[ci]!,
          height: thisRowHeight,
          borderColor: BORDER,
          borderWidth: 0.25,
        });
      }
      const lines = cellLines[ci]!;
      const textX = wrapColumns.has(ci) ? x + 4 : cellTextX(row[ci] ?? "", ci, x, colWidths[ci]!, font) + extra;
      lines.forEach((line, lineIndex) => {
        page.drawText(line, {
          x: textX,
          y: y - padY - fontSize - lineIndex * lineGap,
          size: fontSize,
          font,
          color: TEXT,
        });
      });
      x += colWidths[ci]!;
    });
    if (borders === "rows") {
      page.drawLine({
        start: { x: margin, y: y - thisRowHeight },
        end: { x: margin + usable, y: y - thisRowHeight },
        thickness: 0.4,
        color: BORDER,
      });
    }
    y -= thisRowHeight;
    if (noteHeight) {
      const noteTop = y;
      if (ri % 2 === 1) {
        page.drawRectangle({
          x: margin,
          y: noteTop - noteHeight,
          width: usable,
          height: noteHeight,
          color: ROW_ALT,
        });
      }
      page.drawRectangle({
        x: margin,
        y: noteTop - noteHeight,
        width: usable,
        height: noteHeight,
        borderColor: BORDER,
        borderWidth: 0.25,
      });
      noteLines.forEach((line, lineIndex) => {
        page.drawText(line, {
          x: margin + 8,
          y: noteTop - padY - noteSize - lineIndex * noteGap,
          size: noteSize,
          font,
          color: TEXT,
        });
      });
      y -= noteHeight;
    }
  });

  return { doc, page, y: y - 8, font, bold };
}

export async function createLetterPdfFonts(doc: PDFDocument) {
  return {
    font: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
}

export { MUTED, TEXT };
