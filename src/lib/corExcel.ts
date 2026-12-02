import * as XLSX from "xlsx";
import { formatCorNumber } from "./corLog.js";

export type ParsedCorExcel = {
  sequence: number;
  corNumber: string;
  /** Scope title from B10, then the write-up from A11:A13. */
  description: string;
  dateSent: string | null;
  /** Total Cost from the breakdown footer, rounded to cents. */
  amountRequested: number | null;
  /** Total hours from cell H77. */
  hours: number | null;
};

function cleanLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** "ICBI COR# 002" becomes COR002. The company name and the # are ignored. */
export function corNumberFromHeading(text: string): { sequence: number; corNumber: string } | null {
  const match = text.match(/COR\s*#?\s*(\d{1,3})\b/i);
  if (!match) return null;
  const sequence = Number(match[1]);
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 999) return null;
  return { sequence, corNumber: formatCorNumber(sequence) };
}

export function corExcelDescription(subject: string, lines: string[]): string {
  const title = cleanLine(subject);
  const body = lines.map(cleanLine).filter(Boolean);
  if (title && body.length) return `${title}\n${body.join("\n")}`;
  return title || body.join("\n");
}

function cellValue(sheet: XLSX.WorkSheet, address: string): unknown {
  const cell = sheet[address] as XLSX.CellObject | undefined;
  return cell?.v;
}

function cellLine(sheet: XLSX.WorkSheet, address: string): string {
  const value = cellValue(sheet, address);
  if (value == null) return "";
  return cleanLine(String(value));
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function isoDate(year: number, month: number, day: number): string | null {
  if (year < 1990 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

function moneyFromCell(value: unknown): number | null {
  const amount =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.replace(/[$,]/g, ""))
        : Number.NaN;
  if (!Number.isFinite(amount) || amount < 0 || amount > 9_999_999.99) return null;
  return Math.round(amount * 100) / 100;
}

function hoursFromCell(value: unknown): number | null {
  const hours =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.replace(/,/g, ""))
        : Number.NaN;
  if (!Number.isFinite(hours) || hours < 0 || hours > 99_999.99) return null;
  return Math.round(hours * 100) / 100;
}

/** Total hours sit in H77 on the COR sheet. */
export function corExcelTotalHours(sheet: XLSX.WorkSheet): number | null {
  return hoursFromCell(cellValue(sheet, "H77"));
}

/** The footer label "Total Cost" sits left of the number. The column header with the same words is ignored. */
export function corExcelTotalCost(sheet: XLSX.WorkSheet): number | null {
  let found: { row: number; amount: number } | null = null;
  for (const address of Object.keys(sheet)) {
    if (address.startsWith("!")) continue;
    const cell = sheet[address] as XLSX.CellObject | undefined;
    if (!cell || cleanLine(String(cell.v ?? "")).toLowerCase() !== "total cost") continue;
    const { c, r } = XLSX.utils.decode_cell(address);
    const right = sheet[XLSX.utils.encode_cell({ c: c + 1, r })] as XLSX.CellObject | undefined;
    const amount = moneyFromCell(right?.v);
    if (amount != null && (!found || r >= found.row)) found = { row: r, amount };
  }
  return found?.amount ?? null;
}

function dateFromCell(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return isoDate(value.getFullYear(), value.getMonth() + 1, value.getDate());
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const utc = new Date(Date.UTC(1899, 11, 30));
    utc.setUTCDate(utc.getUTCDate() + Math.floor(value));
    return isoDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
  }
  const text = cleanLine(String(value ?? ""));
  const slash = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!slash) return null;
  return isoDate(Number(slash[3]), Number(slash[1]), Number(slash[2]));
}

/** Read the COR Excel sent to the client. The first sheet holds the heading and scope. */
export function parseCorExcel(bytes: ArrayBuffer): ParsedCorExcel {
  const workbook = XLSX.read(new Uint8Array(bytes), { type: "array", cellDates: true });
  const sheetName = workbook.SheetNames[0];
  const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
  if (!sheet) throw new Error("This Excel file has no sheet.");

  const heading = corNumberFromHeading(cellLine(sheet, "A3"));
  if (!heading) throw new Error("Could not find a COR number. The heading should look like COR# 002.");

  return {
    ...heading,
    description: corExcelDescription(cellLine(sheet, "B10"), [
      cellLine(sheet, "A11"),
      cellLine(sheet, "A12"),
      cellLine(sheet, "A13"),
    ]),
    dateSent: dateFromCell(cellValue(sheet, "B8")),
    amountRequested: corExcelTotalCost(sheet),
    hours: corExcelTotalHours(sheet),
  };
}
