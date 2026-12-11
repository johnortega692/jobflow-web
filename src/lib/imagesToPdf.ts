import { PDFDocument } from "pdf-lib";

/** US Letter, in PDF points. */
export const LETTER_WIDTH = 612;
export const LETTER_HEIGHT = 792;
const PAGE_MARGIN = 36;

export type PdfImageSource = {
  bytes: Uint8Array;
  kind: "png" | "jpg";
};

export function fitImageOnLetter(
  imageWidth: number,
  imageHeight: number,
): { x: number; y: number; width: number; height: number } {
  const maxWidth = LETTER_WIDTH - PAGE_MARGIN * 2;
  const maxHeight = LETTER_HEIGHT - PAGE_MARGIN * 2;
  const safeWidth = imageWidth > 0 ? imageWidth : 1;
  const safeHeight = imageHeight > 0 ? imageHeight : 1;
  const scale = Math.min(maxWidth / safeWidth, maxHeight / safeHeight);
  const width = safeWidth * scale;
  const height = safeHeight * scale;
  return {
    x: (LETTER_WIDTH - width) / 2,
    y: (LETTER_HEIGHT - height) / 2,
    width,
    height,
  };
}

export function imagesPdfFilename(names: string[]): string {
  if (names.length === 1) {
    const base = names[0]?.replace(/\.[^.]+$/, "").trim() || "image";
    return `${base}.pdf`;
  }
  return "images.pdf";
}

/** One letter page per image, scaled to fit and centered. */
export async function imagesToPdfBytes(images: PdfImageSource[]): Promise<Uint8Array> {
  if (!images.length) throw new Error("Add at least one image.");
  const doc = await PDFDocument.create();
  for (const image of images) {
    const embedded = image.kind === "jpg" ? await doc.embedJpg(image.bytes) : await doc.embedPng(image.bytes);
    const page = doc.addPage([LETTER_WIDTH, LETTER_HEIGHT]);
    page.drawImage(embedded, fitImageOnLetter(embedded.width, embedded.height));
  }
  return doc.save();
}
