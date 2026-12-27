import { dropPaintPlaceholders } from "./paintItemLabels.ts";
import {
  addPaintSpecSection,
  applyPaintDraftAutoLabels,
  emptyPaintItem,
  normalizePaintSubmittal,
  paintItemSpecIndex,
  paintSpecAssignment,
  paintSpecSectionsOf,
  type PaintItem,
  type PaintSubmittalData,
} from "../types/tradeDocuments.ts";

export type PaintScheduleDraftItem = {
  id: string;
  label: string;
  manufacturer: string;
  color: string;
  product: string;
  sheen: string;
  surfaces: string;
  unclear?: boolean;
  specIndex: number;
};

export type PaintScheduleDraftPayload = {
  sections: string[];
  items: PaintScheduleDraftItem[];
};

export type PaintScheduleAddResult =
  | { ok: true; next: PaintSubmittalData; addedIds: string[]; alreadyPresentIds: string[] }
  | { ok: false; reason: "locked" | "duplicate" | "empty"; message: string };

const LOCKED_STATUSES = new Set(["issued", "approved", "approved_as_noted", "revise_resubmit", "closed"]);

function labelKey(label: string): string {
  return label.trim().toLowerCase();
}

export function paintScheduleItemIds(items: PaintItem[]): Set<string> {
  const ids = new Set<string>();
  for (const item of items) {
    const id = item.id?.trim();
    if (id) ids.add(id);
  }
  return ids;
}

export function mergeImportedPaintItems(
  current: PaintSubmittalData,
  payload: PaintScheduleDraftPayload,
): PaintScheduleAddResult {
  const draft = normalizePaintSubmittal(current);
  if (LOCKED_STATUSES.has(draft.issue_status)) {
    return {
      ok: false,
      reason: "locked",
      message: "This paint submittal is locked. The import draft was kept and nothing was added.",
    };
  }

  const ready = payload.items.filter((item) => item.id.trim() && item.label.trim());
  if (!ready.length) {
    return { ok: false, reason: "empty", message: "Add at least one labeled row before adding to the submittal." };
  }

  let next = draft;
  for (const section of payload.sections) {
    next = addPaintSpecSection(next, section);
  }
  const sections = paintSpecSectionsOf(next);
  const sectionCount = Math.max(1, sections.length);
  const existingIds = paintScheduleItemIds(next.items);
  const alreadyPresentIds = ready.filter((item) => existingIds.has(item.id)).map((item) => item.id);
  const incoming = ready.filter((item) => !existingIds.has(item.id));

  const labelsBySection = sections.map((_, specIndex) => {
    const seen = new Set<string>();
    for (const item of dropPaintPlaceholders(next.items)) {
      if (paintItemSpecIndex(item, sectionCount) !== specIndex) continue;
      const key = labelKey(item.label);
      if (key) seen.add(key);
    }
    return seen;
  });

  for (const item of incoming) {
    const specIndex = Math.min(sectionCount - 1, Math.max(0, Math.trunc(item.specIndex) || 0));
    const key = labelKey(item.label);
    const seen = labelsBySection[specIndex] ?? labelsBySection[0]!;
    if (seen.has(key)) {
      return {
        ok: false,
        reason: "duplicate",
        message: `${item.label.trim()} is already used in this section. The import draft was kept.`,
      };
    }
    seen.add(key);
  }

  if (!incoming.length) {
    return { ok: true, next, addedIds: [], alreadyPresentIds };
  }

  const mapped: PaintItem[] = incoming.map((item) => {
    const specIndex = Math.min(sectionCount - 1, Math.max(0, Math.trunc(item.specIndex) || 0));
    const surfaces = item.surfaces.trim();
    return {
      ...emptyPaintItem(),
      id: item.id,
      label: item.label.trim(),
      manufacturer: item.manufacturer.trim(),
      color: item.color.trim(),
      product: item.product.trim(),
      sheen: item.sheen.trim(),
      note: surfaces,
      show_note: Boolean(surfaces),
      ...paintSpecAssignment(specIndex),
    };
  });

  const existing = dropPaintPlaceholders(next.items);
  const items = applyPaintDraftAutoLabels({
    ...next,
    items: [...existing, ...mapped],
  });
  return {
    ok: true,
    next: { ...next, items: items.length ? items : [emptyPaintItem()] },
    addedIds: incoming.map((item) => item.id),
    alreadyPresentIds,
  };
}
