import { parseProjectDataBlob } from "./jobInfo.js";
import {
  MAX_IMAGE_BYTES,
  prepareImportedPaintRow,
  savedImportedPaintText,
  type ExtractedPaintRow,
} from "./paintImageImport.js";
import {
  mergeImportedPaintItems,
  type PaintScheduleDraftItem,
  type PaintScheduleDraftPayload,
} from "./paintScheduleAdd.js";
import { recordProjectActivity } from "./projectActivity.js";
import { supabase } from "./supabase.js";
import {
  normalizePaintSubmittal,
  parseProjectTradeData,
  paintItemSpecIndex,
  paintSpecSectionsOf,
  type PaintSubmittalData,
} from "../types/tradeDocuments.js";
import type { PaintProduct } from "./paintCatalog.js";
import type { Json } from "../types/database.js";

export const PAINT_SCHEDULE_IMPORTS_TABLE = "paint_schedule_imports";
export const PAINT_SCHEDULE_IMPORTS_BUCKET = "paint-schedule-imports";

export type PaintScheduleImportStatus = "draft" | "completed";

export type PaintScheduleImportRecord = {
  id: string;
  project_id: string;
  status: PaintScheduleImportStatus;
  revision: number;
  payload: PaintScheduleDraftPayload;
  image_path: string | null;
  image_media_type: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

export type PaintScheduleStoreError = {
  missing: boolean;
  message: string;
};

type ImportRow = {
  id: string;
  project_id: string;
  status: string;
  revision: number;
  payload: unknown;
  image_path: string | null;
  image_media_type: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
};

let pendingFile: File | null = null;

export function setPendingPaintScheduleFile(file: File | null): void {
  pendingFile = file;
}

export function takePendingPaintScheduleFile(): File | null {
  const file = pendingFile;
  pendingFile = null;
  return file;
}

export function paintScheduleSvgRejected(file: File): boolean {
  const type = file.type.trim().toLowerCase();
  const name = file.name.trim().toLowerCase();
  return type === "image/svg+xml" || name.endsWith(".svg");
}

export function paintScheduleImagePreviewMessage(mediaType: string | null | undefined): string | null {
  const type = (mediaType ?? "").trim().toLowerCase();
  if (type === "image/heic" || type === "image/heif" || type === "image/tiff" || type === "image/tif") {
    return "This image type cannot be shown in the browser. The extracted rows are still available to review.";
  }
  return null;
}

export function paintScheduleStoreError(error: { message?: string; code?: string } | null | undefined): PaintScheduleStoreError {
  const message = error?.message?.trim() || "Paint schedule import storage is not available.";
  const missing =
    error?.code === "42P01" ||
    error?.code === "PGRST205" ||
    error?.code === "PGRST202" ||
    /could not find the (table|function)|does not exist|schema cache|bucket not found|Bucket not found/i.test(message);
  return {
    missing,
    message: missing
      ? "Paint schedule import storage is not set up yet. The paint submittal still works. Ask an admin to apply the import migration."
      : message,
  };
}

function asPayload(raw: unknown): PaintScheduleDraftPayload {
  const value = raw && typeof raw === "object" ? (raw as Partial<PaintScheduleDraftPayload>) : {};
  const sections = Array.isArray(value.sections)
    ? value.sections.map((section) => String(section ?? "").trim()).filter(Boolean)
    : [];
  const items = Array.isArray(value.items)
    ? value.items.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const row = item as Partial<PaintScheduleDraftItem>;
        const id = String(row.id ?? "").trim();
        if (!id) return [];
        return [
          {
            id,
            label: String(row.label ?? ""),
            manufacturer: String(row.manufacturer ?? ""),
            color: String(row.color ?? ""),
            product: String(row.product ?? ""),
            sheen: String(row.sheen ?? ""),
            surfaces: String(row.surfaces ?? ""),
            unclear: row.unclear === true,
            specIndex: typeof row.specIndex === "number" && Number.isFinite(row.specIndex) ? Math.max(0, Math.trunc(row.specIndex)) : 0,
          },
        ];
      })
    : [];
  return { sections, items };
}

function asRecord(row: ImportRow): PaintScheduleImportRecord {
  return {
    id: row.id,
    project_id: row.project_id,
    status: row.status === "completed" ? "completed" : "draft",
    revision: row.revision,
    payload: asPayload(row.payload),
    image_path: row.image_path,
    image_media_type: row.image_media_type,
    created_at: row.created_at,
    updated_at: row.updated_at,
    completed_at: row.completed_at,
  };
}

function importsTable() {
  return supabase.from(PAINT_SCHEDULE_IMPORTS_TABLE as never);
}

export function draftItemsFromExtractedRows(
  rows: ExtractedPaintRow[],
  products: PaintProduct[],
  sheens: string[],
): PaintScheduleDraftItem[] {
  return rows.map((row) => {
    const prepared = prepareImportedPaintRow(row, products, sheens);
    return {
      id: crypto.randomUUID(),
      label: prepared.label,
      manufacturer: prepared.manufacturer,
      color: prepared.color,
      product: savedImportedPaintText(prepared.product),
      sheen: savedImportedPaintText(prepared.sheen),
      surfaces: (prepared.surfaces ?? "").trim(),
      unclear: prepared.sheenCheck === true,
      specIndex: prepared.specIndex ?? 0,
    };
  });
}

export async function loadOpenPaintScheduleDraft(
  projectId: string,
): Promise<{ draft: PaintScheduleImportRecord | null; error: PaintScheduleStoreError | null }> {
  const { data, error } = await importsTable()
    .select("*")
    .eq("project_id", projectId)
    .eq("status", "draft")
    .maybeSingle();
  if (error) return { draft: null, error: paintScheduleStoreError(error) };
  return { draft: data ? asRecord(data as ImportRow) : null, error: null };
}

export async function listCompletedPaintScheduleImports(
  projectId: string,
): Promise<{ rows: PaintScheduleImportRecord[]; error: PaintScheduleStoreError | null }> {
  const { data, error } = await importsTable()
    .select("*")
    .eq("project_id", projectId)
    .eq("status", "completed")
    .order("completed_at", { ascending: false });
  if (error) return { rows: [], error: paintScheduleStoreError(error) };
  return { rows: ((data ?? []) as ImportRow[]).map(asRecord), error: null };
}

export async function loadPaintScheduleImport(
  projectId: string,
  importId: string,
): Promise<{ row: PaintScheduleImportRecord | null; error: PaintScheduleStoreError | null }> {
  const { data, error } = await importsTable()
    .select("*")
    .eq("project_id", projectId)
    .eq("id", importId)
    .maybeSingle();
  if (error) return { row: null, error: paintScheduleStoreError(error) };
  return { row: data ? asRecord(data as ImportRow) : null, error: null };
}

export async function uploadPaintScheduleImage(
  projectId: string,
  importId: string,
  file: File,
): Promise<{ path: string; error: PaintScheduleStoreError | null }> {
  if (paintScheduleSvgRejected(file)) {
    return {
      path: "",
      error: { missing: false, message: "SVG files cannot be used for paint schedule import. Choose a PNG, JPG, or another photo." },
    };
  }
  if (!file.type.startsWith("image/")) {
    return { path: "", error: { missing: false, message: "Choose an image file (PNG, JPG, etc.)." } };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return {
      path: "",
      error: {
        missing: false,
        message: "Image is too large for upload. Crop the screenshot or save a smaller copy (under ~3 MB), then try again.",
      },
    };
  }
  const path = `${projectId}/${importId}`;
  const { error } = await supabase.storage.from(PAINT_SCHEDULE_IMPORTS_BUCKET).upload(path, file, {
    upsert: true,
    contentType: file.type || "image/jpeg",
  });
  if (error) return { path: "", error: paintScheduleStoreError(error) };
  return { path, error: null };
}

export async function downloadPaintScheduleImage(path: string): Promise<{ url: string | null; error: PaintScheduleStoreError | null }> {
  const { data, error } = await supabase.storage.from(PAINT_SCHEDULE_IMPORTS_BUCKET).download(path);
  if (error || !data) return { url: null, error: paintScheduleStoreError(error ?? { message: "Could not load the import image." }) };
  return { url: URL.createObjectURL(data), error: null };
}

export async function removePaintScheduleImage(path: string | null | undefined): Promise<void> {
  if (!path) return;
  await supabase.storage.from(PAINT_SCHEDULE_IMPORTS_BUCKET).remove([path]);
}

export async function createPaintScheduleDraft(options: {
  projectId: string;
  file: File;
  payload: PaintScheduleDraftPayload;
  userId: string | null;
}): Promise<{ draft: PaintScheduleImportRecord | null; error: PaintScheduleStoreError | null }> {
  const existing = await loadOpenPaintScheduleDraft(options.projectId);
  if (existing.error) return { draft: null, error: existing.error };
  if (existing.draft) {
    return {
      draft: existing.draft,
      error: { missing: false, message: "An unfinished import is already open for this paint submittal." },
    };
  }

  const id = crypto.randomUUID();
  const uploaded = await uploadPaintScheduleImage(options.projectId, id, options.file);
  if (uploaded.error) return { draft: null, error: uploaded.error };

  const { data, error } = await importsTable()
    .insert({
      id,
      project_id: options.projectId,
      status: "draft",
      revision: 1,
      payload: options.payload,
      image_path: uploaded.path,
      image_media_type: options.file.type || "image/jpeg",
    } as never)
    .select("*")
    .single();

  if (error || !data) {
    await removePaintScheduleImage(uploaded.path);
    return { draft: null, error: paintScheduleStoreError(error ?? { message: "Could not save the import draft." }) };
  }
  return { draft: asRecord(data as ImportRow), error: null };
}

export async function savePaintScheduleDraft(options: {
  draft: PaintScheduleImportRecord;
  payload: PaintScheduleDraftPayload;
  userId: string | null;
}): Promise<{ draft: PaintScheduleImportRecord | null; conflict: boolean; error: PaintScheduleStoreError | null }> {
  const nextRevision = options.draft.revision + 1;
  const { data, error } = await importsTable()
    .update({
      payload: options.payload,
      revision: nextRevision,
    } as never)
    .eq("id", options.draft.id)
    .eq("status", "draft")
    .eq("revision", options.draft.revision)
    .select("*")
    .maybeSingle();
  if (error) return { draft: null, conflict: false, error: paintScheduleStoreError(error) };
  if (!data) {
    return {
      draft: null,
      conflict: true,
      error: {
        missing: false,
        message: "This import was changed in another tab. Reload to see the latest draft. Your last edit was not saved.",
      },
    };
  }
  return { draft: asRecord(data as ImportRow), conflict: false, error: null };
}

export async function discardPaintScheduleDraft(
  draft: PaintScheduleImportRecord,
): Promise<PaintScheduleStoreError | null> {
  const { error } = await importsTable().delete().eq("id", draft.id).eq("status", "draft");
  if (error) return paintScheduleStoreError(error);
  await removePaintScheduleImage(draft.image_path);
  return null;
}

async function closePaintScheduleDraft(importId: string): Promise<PaintScheduleStoreError | null> {
  const { data, error } = await importsTable()
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
    } as never)
    .eq("id", importId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (error) return paintScheduleStoreError(error);
  if (data) return null;
  const { data: existing, error: loadErr } = await importsTable().select("status").eq("id", importId).maybeSingle();
  if (loadErr) return paintScheduleStoreError(loadErr);
  if ((existing as { status?: string } | null)?.status === "completed") return null;
  return { missing: false, message: "The items were added, but the import draft could not be closed. Retry Add to finish closing it." };
}

export async function addPaintScheduleDraftToSubmittal(options: {
  projectId: string;
  draft: PaintScheduleImportRecord;
  userId: string | null;
}): Promise<{
  addedIds: string[];
  error: string | null;
  keptDraft: boolean;
}> {
  const latestDraft = await loadPaintScheduleImport(options.projectId, options.draft.id);
  if (latestDraft.error) return { addedIds: [], error: latestDraft.error.message, keptDraft: true };
  if (!latestDraft.row) return { addedIds: [], error: "This import draft is no longer available.", keptDraft: false };
  if (latestDraft.row.status === "completed") {
    return {
      addedIds: latestDraft.row.payload.items.map((item) => item.id),
      error: null,
      keptDraft: false,
    };
  }
  const draft = latestDraft.row;

  let lastConflict = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data: row, error: loadErr } = await supabase
      .from("projects")
      .select("data")
      .eq("id", options.projectId)
      .single();
    if (loadErr) return { addedIds: [], error: loadErr.message, keptDraft: true };

    const expected = (row?.data ?? null) as Json | null;
    const blob = parseProjectDataBlob(expected);
    const trade = parseProjectTradeData(blob as Json);
    const current = normalizePaintSubmittal(trade.paint_submittal);
    const merged = mergeImportedPaintItems(current, draft.payload);
    if (!merged.ok) return { addedIds: [], error: merged.message, keptDraft: true };

    const nextData = {
      ...blob,
      paint_submittal: merged.next,
    };

    const { data: matched, error: saveErr } = await supabase.rpc(
      "update_project_data_if_match" as never,
      {
        p_project_id: options.projectId,
        p_expected_data: expected,
        p_next_data: nextData,
      } as never,
    );
    if (saveErr) {
      const store = paintScheduleStoreError(saveErr);
      return { addedIds: [], error: store.message, keptDraft: true };
    }
    if (matched !== true) {
      lastConflict = true;
      continue;
    }

    await recordProjectActivity({
      projectId: options.projectId,
      action: "paint_submittal_saved",
      summary: `Added ${merged.addedIds.length || merged.alreadyPresentIds.length} imported paint item${
        (merged.addedIds.length || merged.alreadyPresentIds.length) === 1 ? "" : "s"
      }`,
    });

    const closeErr = await closePaintScheduleDraft(draft.id);
    if (closeErr) {
      const retry = await closePaintScheduleDraft(draft.id);
      if (retry) {
        return {
          addedIds: [...merged.alreadyPresentIds, ...merged.addedIds],
          error: retry.message,
          keptDraft: true,
        };
      }
    }

    return {
      addedIds: [...merged.alreadyPresentIds, ...merged.addedIds],
      error: null,
      keptDraft: false,
    };
  }

  return {
    addedIds: [],
    error: lastConflict
      ? "This project changed while the import was being added. The draft was kept. Reload and try Add again."
      : "Could not add the imported items. The draft was kept.",
    keptDraft: true,
  };
}

export function existingLabelsBySection(submittal: PaintSubmittalData): string[][] {
  const sections = paintSpecSectionsOf(submittal);
  const count = Math.max(1, sections.length);
  return sections.map((_, specIndex) =>
    submittal.items
      .filter((item) => paintItemSpecIndex(item, count) === specIndex)
      .map((item) => item.label),
  );
}
