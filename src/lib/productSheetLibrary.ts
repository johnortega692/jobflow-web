import { paintManufacturerFullName } from "./paintManufacturerName.js";
import { supabase } from "./supabase.js";
import type { SdsAttachmentKind } from "./sdsSectionModel.js";

export const LIBRARY_SHEET_PREFIX = "library/";

export type LibrarySheetKind = Extract<SdsAttachmentKind, "product_data" | "sds">;

export type ProductSheetLibraryRow = {
  id: string;
  kind: LibrarySheetKind;
  manufacturer: string;
  product: string;
  finish_type: string;
  filename: string;
  storage_path: string;
  content_hash: string;
};

const LIBRARY_COLUMNS =
  "id, kind, manufacturer, product, finish_type, filename, storage_path, content_hash";

export function isLibrarySheetPath(path: string): boolean {
  return path.trim().startsWith(LIBRARY_SHEET_PREFIX);
}

export function libraryStoragePath(hash: string): string {
  return `${LIBRARY_SHEET_PREFIX}${hash}.pdf`;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const source = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  const digest = await crypto.subtle.digest("SHA-256", source);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function sheetKey(value: string): string {
  return value.trim().toLowerCase();
}

function fieldMatches(query: string, stored: string): boolean {
  if (!query) return true;
  if (!stored) return false;
  return stored.includes(query) || query.includes(stored);
}

function manufacturerMatches(query: string, stored: string): boolean {
  if (!query) return true;
  const left = sheetKey(paintManufacturerFullName(query));
  const right = sheetKey(paintManufacturerFullName(stored));
  if (!left) return true;
  if (!right) return false;
  return left === right || right.includes(left) || left.includes(right);
}

/** Sheets whose manufacturer and product fit the text already on the section. */
export function matchingLibrarySheets(
  rows: ProductSheetLibraryRow[],
  query: { manufacturer: string; product: string; finish_type?: string },
): ProductSheetLibraryRow[] {
  const manufacturer = sheetKey(query.manufacturer);
  const product = sheetKey(query.product);
  const finish = sheetKey(query.finish_type ?? "");
  if (!manufacturer && !product) return [];
  return rows
    .filter(
      (row) =>
        manufacturerMatches(manufacturer, row.manufacturer) &&
        fieldMatches(product, sheetKey(row.product)),
    )
    .sort((a, b) => {
      if (finish) {
        const rank = (row: ProductSheetLibraryRow) => {
          const stored = sheetKey(row.finish_type);
          if (stored === finish) return 0;
          if (!stored) return 1;
          return 2;
        };
        const byFinish = rank(a) - rank(b);
        if (byFinish) return byFinish;
      }
      return `${a.manufacturer} ${a.product} ${a.finish_type}`.localeCompare(
        `${b.manufacturer} ${b.product} ${b.finish_type}`,
        undefined,
        { sensitivity: "base" },
      );
    });
}

function asRow(value: unknown): ProductSheetLibraryRow | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<ProductSheetLibraryRow>;
  if (row.kind !== "product_data" && row.kind !== "sds") return null;
  if (!row.id || !row.storage_path || !row.content_hash) return null;
  return {
    id: row.id,
    kind: row.kind,
    manufacturer: row.manufacturer ?? "",
    product: row.product ?? "",
    finish_type: row.finish_type ?? "",
    filename: row.filename ?? "",
    storage_path: row.storage_path,
    content_hash: row.content_hash,
  };
}

export type LibraryProductGroup = {
  key: string;
  manufacturer: string;
  product: string;
  finish_type: string;
  sheets: ProductSheetLibraryRow[];
};

function libraryProductKey(row: Pick<ProductSheetLibraryRow, "manufacturer" | "product" | "finish_type">): string {
  return [
    sheetKey(paintManufacturerFullName(row.manufacturer)),
    sheetKey(row.product),
    sheetKey(row.finish_type),
  ].join("|");
}

/** One library row per manufacturer, product, and finish, with every saved sheet for that product. */
export function libraryProductGroups(rows: ProductSheetLibraryRow[]): LibraryProductGroup[] {
  const groups = new Map<string, LibraryProductGroup>();
  for (const row of rows) {
    const key = libraryProductKey(row);
    const existing = groups.get(key);
    if (existing) {
      existing.sheets.push(row);
      continue;
    }
    groups.set(key, {
      key,
      manufacturer: row.manufacturer.trim(),
      product: row.product.trim(),
      finish_type: row.finish_type.trim(),
      sheets: [row],
    });
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      sheets: [...group.sheets].sort((a, b) => {
        if (a.kind !== b.kind) return a.kind === "product_data" ? -1 : 1;
        return a.filename.localeCompare(b.filename, undefined, { sensitivity: "base" });
      }),
    }))
    .sort((a, b) =>
      `${a.manufacturer} ${a.product} ${a.finish_type}`.localeCompare(
        `${b.manufacturer} ${b.product} ${b.finish_type}`,
        undefined,
        { sensitivity: "base" },
      ),
    );
}

export function libraryProductGroupsMatching(
  groups: LibraryProductGroup[],
  query: string,
): LibraryProductGroup[] {
  const tokens = sheetKey(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return groups;
  return groups.filter((group) => {
    const haystack = [
      group.manufacturer,
      paintManufacturerFullName(group.manufacturer),
      group.product,
      group.finish_type,
      ...group.sheets.map((sheet) => sheet.filename),
    ]
      .map(sheetKey)
      .join(" ");
    return tokens.every((token) => haystack.includes(token));
  });
}

/** Sheets saved for this catalog product, including ones added from a job section. */
export function librarySheetsForCatalogProduct(
  rows: ProductSheetLibraryRow[],
  product: { manufacturer: string; product: string; product_manufacturer?: string },
): ProductSheetLibraryRow[] {
  const manufacturers = new Set(
    [product.product_manufacturer, product.manufacturer]
      .map((value) => sheetKey(paintManufacturerFullName(value ?? "")))
      .filter(Boolean),
  );
  const name = sheetKey(product.product);
  if (!name) return [];
  return rows.filter(
    (row) =>
      manufacturers.has(sheetKey(paintManufacturerFullName(row.manufacturer))) &&
      sheetKey(row.product) === name,
  );
}

export async function removeLibrarySheet(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("product_sheet_library")
    .select("id, storage_path")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.storage_path) return;
  const { data: shares, error: shareError } = await supabase
    .from("product_sheet_library")
    .select("id")
    .eq("storage_path", data.storage_path)
    .neq("id", id);
  if (shareError) throw new Error(shareError.message);
  const { error: deleteError } = await supabase.from("product_sheet_library").delete().eq("id", id);
  if (deleteError) throw new Error(deleteError.message);
  if (!shares?.length) {
    const { error: storageError } = await supabase.storage.from("sds-files").remove([data.storage_path]);
    if (storageError) throw new Error(storageError.message);
  }
}

export async function listProductSheetLibrary(): Promise<ProductSheetLibraryRow[]> {
  const { data, error } = await supabase
    .from("product_sheet_library")
    .select(LIBRARY_COLUMNS)
    .order("manufacturer")
    .order("product");
  if (error) throw new Error(error.message);
  return (data ?? []).map(asRow).filter((row): row is ProductSheetLibraryRow => row !== null);
}

export async function findLibrarySheetByHash(hash: string): Promise<ProductSheetLibraryRow | null> {
  const { data, error } = await supabase
    .from("product_sheet_library")
    .select(LIBRARY_COLUMNS)
    .eq("content_hash", hash)
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return asRow(data);
}

export async function savePdfToLibrary(input: {
  bytes: Uint8Array;
  filename: string;
  kind: LibrarySheetKind;
  manufacturer: string;
  product: string;
  finish_type: string;
}): Promise<ProductSheetLibraryRow> {
  const manufacturer = input.manufacturer.trim();
  const product = input.product.trim();
  const finish_type = input.finish_type.trim();
  if (!manufacturer && !product) {
    throw new Error("Enter a manufacturer or product before saving this sheet.");
  }

  const content_hash = await sha256Hex(input.bytes);
  const { data: hashed, error: hashError } = await supabase
    .from("product_sheet_library")
    .select(LIBRARY_COLUMNS)
    .eq("content_hash", content_hash);
  if (hashError) throw new Error(hashError.message);
  const copies = (hashed ?? []).map(asRow).filter((row): row is ProductSheetLibraryRow => row !== null);
  const storage_path = copies[0]?.storage_path || libraryStoragePath(content_hash);
  if (!copies.length) {
    const { error: uploadError } = await supabase.storage
      .from("sds-files")
      .upload(storage_path, new Blob([input.bytes as BlobPart], { type: "application/pdf" }), {
        upsert: true,
        contentType: "application/pdf",
      });
    if (uploadError) throw new Error(uploadError.message);
  }

  const sameLabel = copies.find(
    (row) =>
      row.kind === input.kind &&
      sheetKey(row.manufacturer) === sheetKey(manufacturer) &&
      sheetKey(row.product) === sheetKey(product) &&
      sheetKey(row.finish_type) === sheetKey(finish_type),
  );
  if (sameLabel) return sameLabel;

  const filename = input.filename.trim() || copies[0]?.filename || "sheet.pdf";
  const { data, error } = await supabase
    .from("product_sheet_library")
    .insert({
      kind: input.kind,
      manufacturer,
      product,
      finish_type,
      filename,
      storage_path,
      content_hash,
    })
    .select(LIBRARY_COLUMNS)
    .single();
  if (error) {
    const { data: again } = await supabase
      .from("product_sheet_library")
      .select(LIBRARY_COLUMNS)
      .eq("content_hash", content_hash);
    const found = (again ?? [])
      .map(asRow)
      .find(
        (row) =>
          row &&
          row.kind === input.kind &&
          sheetKey(row.manufacturer) === sheetKey(manufacturer) &&
          sheetKey(row.product) === sheetKey(product) &&
          sheetKey(row.finish_type) === sheetKey(finish_type),
      );
    if (found) return found;
    throw new Error(error.message);
  }
  const row = asRow(data);
  if (!row) throw new Error("Saved sheet could not be read back.");
  return row;
}
