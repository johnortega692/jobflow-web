import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import * as XLSX from "xlsx";
import { downloadPdfBytes } from "./pdfDownload";
import {
  formatContractUsd,
  JOB_WORK_STATUS_LABEL,
  type GcYearGroup,
  type GcYearStatusFilter,
  type GcYearSummary,
} from "./gcYearSummary";

const STATUS_FILTER_LABEL: Record<GcYearStatusFilter, string> = {
  all: "All",
  open: "Open only",
  completed: "Completed",
};

export type GcYearExportView = {
  year: number;
  statusFilter: GcYearStatusFilter;
  gcQuery: string;
  summary: GcYearSummary;
  groups: GcYearGroup[];
};

function fileStem(view: GcYearExportView): string {
  const filter = view.statusFilter === "all" ? "" : ` ${STATUS_FILTER_LABEL[view.statusFilter]}`;
  const query = view.gcQuery.trim() ? ` ${view.gcQuery.trim()}` : "";
  return `Projects by GC ${view.year}${filter}${query}`.replace(/[^\w .-]+/g, "").trim();
}

export function exportGcYearExcel(view: GcYearExportView): void {
  const gcRows = view.groups.map((group) => ({
    GC: group.gc,
    Contract: group.contractAmount,
    Jobs: group.qty,
    "Not started": group.statusCounts.not_started,
    "In progress": group.statusCounts.in_progress,
    Complete: group.statusCounts.complete,
    "Open $": group.openAmount,
  }));
  const jobRows = view.groups.flatMap((group) =>
    group.jobs.map((job) => ({
      GC: group.gc,
      "Job #": job.jobNumber,
      "Job name": job.jobName,
      Trade: job.trade,
      Status: JOB_WORK_STATUS_LABEL[job.status],
      Contract: job.contractAmount,
      "Open $": job.openAmount,
    })),
  );
  const exportedContract = view.groups.reduce((sum, group) => sum + group.contractAmount, 0);
  const exportedOpen = view.groups.reduce((sum, group) => sum + group.openAmount, 0);
  const exportedJobs = view.groups.reduce((sum, group) => sum + group.qty, 0);
  const infoRows: (string | number)[][] = [
    ["Year", view.year],
    ["Status", STATUS_FILTER_LABEL[view.statusFilter]],
    ["GC filter", view.gcQuery.trim() || "All"],
    ["Exported GCs", view.groups.length],
    ["Exported jobs", exportedJobs],
    ["Exported contract", exportedContract],
    ["Exported open $", exportedOpen],
    ["Year open backlog", view.summary.openAmount],
    ["Year completed", view.summary.completedAmount],
    ["Year total contract", view.summary.totalAmount],
    ["Exported", new Date().toLocaleString()],
  ];

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(gcRows), "GCs");
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(jobRows), "Jobs");
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(infoRows), "Totals");
  XLSX.writeFile(book, `${fileStem(view)}.xlsx`);
}

const PAGE_W = 792;
const PAGE_H = 612;
const MARGIN = 36;
const ROW_H = 16;
const HEAD_H = 20;

function drawText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  font: PDFFont,
  size: number,
  color = rgb(0.1, 0.12, 0.16),
) {
  page.drawText(text, { x, y, size, font, color });
}

function fit(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let next = text;
  while (next.length > 1 && font.widthOfTextAtSize(`${next}…`, size) > maxWidth) next = next.slice(0, -1);
  return `${next}…`;
}

export async function exportGcYearPdf(view: GcYearExportView): Promise<void> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.12, 0.16);
  const muted = rgb(0.35, 0.38, 0.45);
  const line = rgb(0.82, 0.84, 0.88);
  const cols = [
    { label: "GC / job", x: MARGIN, width: 280 },
    { label: "Status", x: 320, width: 90 },
    { label: "Jobs", x: 420, width: 40 },
    { label: "Contract", x: 470, width: 130 },
    { label: "Open $", x: 610, width: 146 },
  ];

  let page = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - MARGIN;

  function newPage() {
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
    drawHeader(false);
  }

  function ensure(height: number) {
    if (y - height < MARGIN) newPage();
  }

  function drawHeader(first: boolean) {
    if (first) {
      drawText(page, `Projects by GC · ${view.year}`, MARGIN, y - 16, bold, 16, ink);
      y -= 22;
      const filter = [
        STATUS_FILTER_LABEL[view.statusFilter],
        view.gcQuery.trim() ? `GC: ${view.gcQuery.trim()}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      drawText(page, filter || "All general contractors", MARGIN, y - 11, font, 9, muted);
      y -= 18;
      drawText(
        page,
        `Open backlog ${formatContractUsd(view.summary.openAmount)}   Completed ${formatContractUsd(view.summary.completedAmount)}   Total ${formatContractUsd(view.summary.totalAmount)}   ${view.groups.length} GC${view.groups.length === 1 ? "" : "s"}`,
        MARGIN,
        y - 11,
        font,
        9,
        ink,
      );
      y -= 22;
    }
    ensure(HEAD_H);
    page.drawRectangle({ x: MARGIN, y: y - HEAD_H, width: PAGE_W - MARGIN * 2, height: HEAD_H, color: rgb(0.93, 0.94, 0.96) });
    for (const col of cols) drawText(page, col.label, col.x, y - 14, bold, 8, muted);
    y -= HEAD_H;
  }

  drawHeader(true);

  for (const group of view.groups) {
    ensure(ROW_H);
    page.drawLine({
      start: { x: MARGIN, y },
      end: { x: PAGE_W - MARGIN, y },
      thickness: 0.4,
      color: line,
    });
    const rowY = y - 12;
    drawText(page, fit(group.gc, bold, 9, cols[0]!.width - 8), cols[0]!.x, rowY, bold, 9);
    drawText(page, String(group.qty), cols[2]!.x, rowY, font, 9);
    drawText(page, formatContractUsd(group.contractAmount), cols[3]!.x, rowY, font, 9);
    drawText(page, formatContractUsd(group.openAmount), cols[4]!.x, rowY, font, 9);
    y -= ROW_H;

    for (const job of group.jobs) {
      ensure(ROW_H);
      const jobY = y - 12;
      const label = `${job.jobNumber}  ${job.jobName}`;
      drawText(page, fit(label, font, 8, cols[0]!.width - 18), cols[0]!.x + 12, jobY, font, 8, muted);
      drawText(page, JOB_WORK_STATUS_LABEL[job.status], cols[1]!.x, jobY, font, 8, muted);
      drawText(page, formatContractUsd(job.contractAmount), cols[3]!.x, jobY, font, 8, muted);
      drawText(page, formatContractUsd(job.openAmount), cols[4]!.x, jobY, font, 8, muted);
      y -= ROW_H;
    }
  }

  downloadPdfBytes(await doc.save(), `${fileStem(view)}.pdf`);
}
