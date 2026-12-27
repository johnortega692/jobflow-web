/** Paint schedule image import — client helpers. */

import { emptyPaintItem, type PaintItem } from "../types/tradeDocuments";
import { authFetch } from "./apiAuth";
import {
  formatSheenSelection,
  matchCatalogPaintProduct,
  type PaintProduct,
} from "./paintCatalog";

export type ExtractedPaintRow = {
  label: string;
  manufacturer: string;
  color: string;
  product?: string;
  sheen?: string;
  surfaces?: string;
  unclear?: boolean;
  productCheck?: boolean;
  sheenCheck?: boolean;
  specIndex?: number;
};

function foldName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function splitImportList(value: string): string[] {
  return value
    .split(/\s*(?:,|;|\/|&|\band\b)\s*/i)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Display hints must never be stored as product or sheen text. */
export function savedImportedPaintText(value: string | undefined): string {
  const trimmed = (value ?? "").trim();
  const key = trimmed.toLowerCase();
  if (!trimmed || key === "not listed" || key === "check") return "";
  return trimmed;
}

function importedHintFlags(value: string | undefined): { text: string; check: boolean } {
  const trimmed = (value ?? "").trim();
  const key = trimmed.toLowerCase();
  if (key === "check") return { text: "", check: true };
  return { text: savedImportedPaintText(trimmed), check: false };
}

export function catalogPaintProductMatch(
  products: PaintProduct[],
  rawProduct: string,
): PaintProduct | undefined {
  const folded = foldName(rawProduct);
  if (!folded) return undefined;
  return products.find((product) => foldName(product.product) === folded);
}

/** Closest catalog name contained in the schedule wording. Never applied automatically. */
export function suggestCatalogPaintProduct(
  products: PaintProduct[],
  rawProduct: string,
): PaintProduct | undefined {
  const folded = foldName(rawProduct);
  if (!folded || catalogPaintProductMatch(products, rawProduct)) return undefined;
  const candidates = products.filter((product) => {
    const name = foldName(product.product);
    return Boolean(name) && (folded.startsWith(`${name} `) || name.startsWith(`${folded} `));
  });
  candidates.sort((a, b) => foldName(b.product).length - foldName(a.product).length);
  return candidates[0];
}

/** Match catalog names when exact. Keep unmatched schedule wording. Blank stays blank. */
export function prepareImportedPaintRow(
  row: ExtractedPaintRow,
  _products: PaintProduct[] = [],
  sheens: string[] = [],
): ExtractedPaintRow {
  const product = "";
  const manufacturer = row.manufacturer;

  const sheenHint = importedHintFlags(row.sheen);
  const rawSheen = sheenHint.text;
  let sheen = "";
  let sheenCheck = Boolean(row.sheenCheck || sheenHint.check);
  if (rawSheen) {
    const matched: string[] = [];
    let unmatched = false;
    for (const part of splitImportList(rawSheen)) {
      const hit = sheens.find((option) => foldName(option) === foldName(part));
      if (hit) {
        if (!matched.some((item) => foldName(item) === foldName(hit))) matched.push(hit);
      } else {
        unmatched = true;
        if (!matched.some((item) => foldName(item) === foldName(part))) matched.push(part);
      }
    }
    sheen = formatSheenSelection(matched);
    if (unmatched) sheenCheck = true;
  }

  return {
    ...row,
    manufacturer,
    product,
    sheen,
    surfaces: (row.surfaces ?? "").trim(),
    productCheck: false,
    sheenCheck: Boolean(sheenCheck || row.unclear),
  };
}

export function paintItemsFromExtractedRows(
  rows: ExtractedPaintRow[],
  products: PaintProduct[] = [],
): PaintItem[] {
  return rows.map((row) => {
    const product = savedImportedPaintText(row.product);
    const sheen = savedImportedPaintText(row.sheen);
    const matched = matchCatalogPaintProduct(products, product, row.manufacturer);
    const surfaces = (row.surfaces ?? "").trim();
    return {
      ...emptyPaintItem(),
      label: row.label,
      manufacturer: matched.manufacturer || row.manufacturer,
      color: row.color,
      product: product || matched.product,
      sheen,
      note: surfaces,
      show_note: Boolean(surfaces),
      spec_index: row.specIndex ?? 0,
    };
  });
}

async function fileToBase64(file: File): Promise<{ data: string; mediaType: string }> {
  const mediaType = file.type || "image/jpeg";
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return { data: btoa(binary), mediaType };
}

/** Image from Ctrl+V / paste event */
export function imageFileFromDataTransfer(dataTransfer: DataTransfer | null): File | null {
  if (!dataTransfer) return null;
  for (const item of dataTransfer.items) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return null;
}

/** Image from clipboard API (Paste button) */
export async function imageFileFromClipboard(): Promise<File | null> {
  if (!navigator.clipboard?.read) {
    throw new Error("Clipboard read not supported in this browser. Click this box and press Ctrl+V instead.");
  }
  const items = await navigator.clipboard.read();
  for (const item of items) {
    for (const type of item.types) {
      if (type.startsWith("image/")) {
        const blob = await item.getType(type);
        const ext = type.split("/")[1]?.replace("jpeg", "jpg") || "png";
        return new File([blob], `clipboard.${ext}`, { type: blob.type || type });
      }
    }
  }
  return null;
}

export const MAX_IMAGE_BYTES = 3_500_000;

async function readApiJson(res: Response): Promise<{ items?: ExtractedPaintRow[]; error?: string }> {
  const text = await res.text();
  try {
    return JSON.parse(text) as { items?: ExtractedPaintRow[]; error?: string };
  } catch {
    const snippet = text.trim().slice(0, 160);
    if (snippet.includes("FUNCTION_INVOCATION_FAILED") || snippet.startsWith("A server error")) {
      throw new Error(
        "AI import server is not running on Vercel yet. Add ANTHROPIC_API_KEY under Project → Settings → Environment Variables, then redeploy the latest build (not an old failed one).",
      );
    }
    throw new Error(snippet || `Import failed (${res.status})`);
  }
}

export async function extractPaintFromImage(
  file: File,
  signal?: AbortSignal,
): Promise<ExtractedPaintRow[]> {
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(
      "Image is too large for upload. Crop the screenshot or save a smaller copy (under ~3 MB), then try again.",
    );
  }

  const { data, mediaType } = await fileToBase64(file);
  const res = await authFetch("/api/extract-paint", {
    method: "POST",
    body: JSON.stringify({ image_base64: data, media_type: mediaType }),
    signal,
  });
  const body = await readApiJson(res);
  if (!res.ok) {
    throw new Error(body.error ?? `Import failed (${res.status})`);
  }
  if (!body.items?.length) throw new Error("No paint items found in the image.");
  return body.items;
}
