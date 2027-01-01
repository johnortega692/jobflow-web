import { PDFArray, PDFName, PDFString } from "pdf-lib";
/** Internal page link — rect is PDF coords [left, bottom, right, top]. */
export function addInternalPageLink(page, targetPageIndex, rect) {
    const doc = page.doc;
    const pages = doc.getPages();
    const target = pages[targetPageIndex];
    if (!target)
        return;
    const link = doc.context.register(doc.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: rect,
        Border: [0, 0, 0],
        Dest: [target.ref, "Fit"],
    }));
    const existing = page.node.lookup(PDFName.of("Annots"));
    if (existing instanceof PDFArray) {
        existing.push(link);
    }
    else {
        page.node.set(PDFName.of("Annots"), doc.context.obj([link]));
    }
}
/** Clickable web link. Rect is PDF coords [left, bottom, right, top]. */
export function addExternalUrlLink(page, url, rect) {
    const href = url.trim();
    if (!/^https?:\/\//i.test(href))
        return;
    const doc = page.doc;
    const link = doc.context.register(doc.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: rect,
        Border: [0, 0, 0],
        A: {
            Type: "Action",
            S: "URI",
            URI: PDFString.of(href),
        },
    }));
    const existing = page.node.lookup(PDFName.of("Annots"));
    if (existing instanceof PDFArray) {
        existing.push(link);
    }
    else {
        page.node.set(PDFName.of("Annots"), doc.context.obj([link]));
    }
}
