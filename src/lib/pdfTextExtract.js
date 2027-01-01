import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
function linesFromPdfTextItems(items, tolerance = 3) {
    const rows = [];
    for (const raw of items) {
        if (!raw || typeof raw !== "object" || !("str" in raw))
            continue;
        const item = raw;
        if (!item.str?.trim())
            continue;
        const t = item.transform;
        if (!t || t.length < 6)
            continue;
        rows.push({ x: t[4], y: t[5], str: item.str });
    }
    rows.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    let group = [];
    let y0 = null;
    function flush() {
        if (!group.length)
            return;
        lines.push(group
            .sort((a, b) => a.x - b.x)
            .map((g) => g.str)
            .join(" ")
            .replace(/\s+/g, " ")
            .trim());
    }
    for (const row of rows) {
        if (y0 === null || Math.abs(row.y - y0) <= tolerance) {
            group.push(row);
            if (y0 === null)
                y0 = row.y;
        }
        else {
            flush();
            group = [row];
            y0 = row.y;
        }
    }
    flush();
    return lines;
}
/** One visual line per row, fragments left to right, kept in PDF page order. */
export async function extractPdfTextPages(fileBytes) {
    const doc = await getDocument({ data: fileBytes.slice(0) }).promise;
    const pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        pages.push(fragRowsFromPdfTextItems(content.items));
    }
    return pages;
}
/** One visual line per row, fragments left to right. Used by vendor invoice readers. */
export async function extractPdfTextRows(fileBytes) {
    const pages = await extractPdfTextPages(fileBytes);
    return pages.flat();
}
function fragRowsFromPdfTextItems(items, tolerance = 3) {
    const frags = [];
    for (const raw of items) {
        if (!raw || typeof raw !== "object" || !("str" in raw))
            continue;
        const item = raw;
        if (!item.str?.trim())
            continue;
        const t = item.transform;
        if (!t || t.length < 6)
            continue;
        frags.push({ x: t[4], y: t[5], str: item.str });
    }
    frags.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    let group = [];
    let y0 = null;
    function flush() {
        if (!group.length)
            return;
        rows.push(group.sort((a, b) => a.x - b.x).map((frag) => ({ x: frag.x, str: frag.str })));
    }
    for (const frag of frags) {
        if (y0 === null || Math.abs(frag.y - y0) <= tolerance) {
            group.push(frag);
            if (y0 === null)
                y0 = frag.y;
        }
        else {
            flush();
            group = [frag];
            y0 = frag.y;
        }
    }
    flush();
    return rows;
}
/** Extract plain text from a searchable PDF (all pages, line-oriented). */
export async function extractPdfPlainText(fileBytes) {
    const doc = await getDocument({ data: fileBytes }).promise;
    const pageLines = [];
    for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        pageLines.push(...linesFromPdfTextItems(content.items));
    }
    return pageLines.join("\n");
}
