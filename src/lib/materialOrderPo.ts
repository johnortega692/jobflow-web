import { trackerLineTrade, type WcTrackerLineState } from "../types/fieldTracker";
import { parseProjectTradeData, type FrpItem, type TrackItem } from "../types/tradeDocuments";
import { supabase } from "./supabase";

export type MaterialOrderPoScope = "wallcovering" | "frp" | "fwp" | "paint";

export type MaterialOrderPoItem = {
  name: string;
  detail?: string;
  quantity?: string;
};

function normalizeJobCode(jobNumber: string): string {
  const trimmed = jobNumber.trim();
  const first = trimmed.split(/\s+/)[0] ?? "";
  return first || "JOB";
}

export type MaterialOrderPoRow = {
  id: string;
  projectId: string;
  jobNumber: string;
  jobName: string;
  poNumber: string;
  scope: MaterialOrderPoScope;
  vendorLabel: string;
  deliveryAddress: string;
  createdByName: string;
  receivedField: boolean;
  completed: boolean;
  createdAt: string;
  orderedItems: MaterialOrderPoItem[];
};

type MaterialOrderPoDbRow = {
  id: string;
  project_id: string;
  job_number: string;
  job_name: string;
  po_number: string;
  scope: MaterialOrderPoScope;
  vendor_label: string;
  delivery_address: string;
  created_by_name: string;
  received_field: boolean;
  completed: boolean;
  created_at: string;
  ordered_items?: unknown;
};

const MATERIAL_ORDER_PO_SELECT =
  "id, project_id, job_number, job_name, po_number, scope, vendor_label, delivery_address, created_by_name, received_field, completed, created_at, ordered_items";

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseMaterialOrderPoItems(raw: unknown): MaterialOrderPoItem[] {
  if (!Array.isArray(raw)) return [];
  const items: MaterialOrderPoItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const name = asText(row.name);
    if (!name) continue;
    const detail = asText(row.detail);
    const quantity = asText(row.quantity);
    items.push({
      name,
      ...(detail ? { detail } : {}),
      ...(quantity ? { quantity } : {}),
    });
  }
  return items;
}

export function materialOrderPoItemLabel(item: MaterialOrderPoItem): string {
  const name = [item.name, item.detail].filter(Boolean).join(" · ");
  const quantity = item.quantity?.trim() ?? "";
  return quantity ? `${quantity} ${name}` : name;
}

function joinDetail(parts: Array<string | undefined>): string {
  return parts.map((part) => part?.trim() ?? "").filter(Boolean).join(" · ");
}

function quantityText(qty: string | undefined, unit: string | undefined): string {
  return [qty?.trim() ?? "", unit?.trim() ?? ""].filter(Boolean).join(" ");
}

export function materialOrderItemsFromWallcovering(
  items: Array<{
    label?: string;
    product?: string;
    manufacturer?: string;
    color?: string;
    quantity?: string;
    qty?: string;
    unit?: string;
    notes?: string;
  }>,
): MaterialOrderPoItem[] {
  return items
    .map((item) => {
      const name = joinDetail([item.label, item.product]) || asText(item.product) || asText(item.label);
      if (!name) return null;
      const detail = joinDetail([item.manufacturer, item.color, item.notes]);
      const quantity = quantityText(item.quantity ?? item.qty, item.unit);
      return {
        name,
        ...(detail ? { detail } : {}),
        ...(quantity ? { quantity } : {}),
      };
    })
    .filter((item): item is MaterialOrderPoItem => Boolean(item));
}

export function materialOrderItemsFromFrp(
  items: Array<{
    label?: string;
    product?: string;
    manufacturer?: string;
    color?: string;
    panel_size?: string;
    trim_size?: string;
    quantity?: string;
    unit?: string;
    notes?: string;
  }>,
): MaterialOrderPoItem[] {
  return items
    .map((item) => {
      const name = joinDetail([item.label, item.product]) || asText(item.product) || asText(item.label);
      if (!name) return null;
      const detail = joinDetail([item.manufacturer, item.color, item.panel_size, item.trim_size, item.notes]);
      const quantity = quantityText(item.quantity, item.unit);
      return {
        name,
        ...(detail ? { detail } : {}),
        ...(quantity ? { quantity } : {}),
      };
    })
    .filter((item): item is MaterialOrderPoItem => Boolean(item));
}

export function materialOrderItemsFromTrack(
  items: Array<{
    product?: string;
    mat_code?: string;
    quantity?: string;
    unit?: string;
  }>,
): MaterialOrderPoItem[] {
  return items
    .map((item) => {
      const name = asText(item.product) || asText(item.mat_code);
      if (!name) return null;
      const detail = asText(item.mat_code) && asText(item.product) ? asText(item.mat_code) : "";
      const quantity = quantityText(item.quantity, item.unit);
      return {
        name,
        ...(detail ? { detail } : {}),
        ...(quantity ? { quantity } : {}),
      };
    })
    .filter((item): item is MaterialOrderPoItem => Boolean(item));
}

export function materialOrderItemsFromPaint(
  items: Array<{
    label?: string;
    manufacturer?: string;
    product?: string;
    color?: string;
    sheen?: string;
    qty?: string;
  }>,
): MaterialOrderPoItem[] {
  return items
    .map((item) => {
      const name = joinDetail([item.color, item.product]) || asText(item.product) || asText(item.color);
      if (!name) return null;
      const detail = joinDetail([item.label, item.manufacturer, item.sheen]);
      const quantity = asText(item.qty);
      return {
        name,
        ...(detail ? { detail } : {}),
        ...(quantity ? { quantity } : {}),
      };
    })
    .filter((item): item is MaterialOrderPoItem => Boolean(item));
}

function mapMaterialOrderPoRow(row: MaterialOrderPoDbRow): MaterialOrderPoRow {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    jobNumber: String(row.job_number ?? ""),
    jobName: String(row.job_name ?? ""),
    poNumber: String(row.po_number ?? ""),
    scope: row.scope,
    vendorLabel: String(row.vendor_label ?? ""),
    deliveryAddress: String(row.delivery_address ?? ""),
    createdByName: String(row.created_by_name ?? ""),
    receivedField: Boolean(row.received_field),
    completed: Boolean(row.completed),
    createdAt: String(row.created_at ?? ""),
    orderedItems: parseMaterialOrderPoItems(row.ordered_items),
  };
}

function localDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function orderDateKey(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (match) {
    const year = match[3].length === 2 ? `20${match[3]}` : match[3];
    return `${year}-${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}`;
  }
  return localDateKey(trimmed);
}

function trackerLineItem(line: WcTrackerLineState): MaterialOrderPoItem | null {
  const name =
    joinDetail([line.label, line.product]) ||
    asText(line.wallcoveringName) ||
    asText(line.product) ||
    asText(line.label);
  if (!name) return null;
  const detail = joinDetail([line.manufacturer, line.color, line.orderNotes]);
  const quantity = quantityText(line.orderQty, line.orderUnit);
  return {
    name,
    ...(detail ? { detail } : {}),
    ...(quantity ? { quantity } : {}),
  };
}

function reconstructTrackerItems(
  lines: WcTrackerLineState[],
  scope: MaterialOrderPoScope,
  poDate: string,
  previousPoDate: string,
  isNewest: boolean,
): MaterialOrderPoItem[] {
  const wantedTrade = scope === "paint" ? "paint" : "wallcovering";
  const scoped = lines.filter((line) => trackerLineTrade(line) === wantedTrade && line.materialOrder);
  const dated = scoped.filter((line) => orderDateKey(line.dateOrdered) === poDate);
  if (dated.length) return dated.map(trackerLineItem).filter((item): item is MaterialOrderPoItem => Boolean(item));
  if (!isNewest) return [];
  return scoped
    .filter((line) => {
      const orderedOn = orderDateKey(line.dateOrdered);
      if (line.orderSelected) return !previousPoDate || !orderedOn || orderedOn > previousPoDate;
      return Boolean(orderedOn) && orderedOn >= poDate;
    })
    .map(trackerLineItem)
    .filter((item): item is MaterialOrderPoItem => Boolean(item));
}

function reconstructFrpItems(items: FrpItem[]): MaterialOrderPoItem[] {
  const selected = items.filter((item) => item.order);
  const source = selected.length ? selected : items.filter((item) => item.manufacturer.trim() || item.product.trim() || item.label.trim());
  return materialOrderItemsFromFrp(source);
}

function reconstructTrackItems(items: TrackItem[]): MaterialOrderPoItem[] {
  const selected = items.filter((item) => item.order);
  const source = selected.length ? selected : items.filter((item) => item.product.trim() || item.mat_code.trim());
  return materialOrderItemsFromTrack(source);
}

export async function previewNextMaterialOrderPo(jobNumber: string): Promise<string> {
  const code = normalizeJobCode(jobNumber);
  const { data, error } = await supabase.rpc("jobflow_preview_next_po_number" as never, {
    p_job_code: code,
  } as never);
  if (error) throw new Error(error.message);
  return String(data ?? "");
}

export async function allocateNextMaterialOrderPo(jobNumber: string): Promise<string> {
  const code = normalizeJobCode(jobNumber);
  const { data, error } = await supabase.rpc("field_tools_next_po_number" as never, {
    p_job_code: code,
  } as never);
  if (error) throw new Error(error.message);
  const po = String(data ?? "").trim();
  if (!po) throw new Error("Could not allocate PO number.");
  return po;
}

export async function ensureMaterialOrderPoSequencePast(
  jobNumber: string,
  poNumber: string,
): Promise<void> {
  const { error } = await supabase.rpc("jobflow_ensure_po_sequence_past" as never, {
    p_job_code: normalizeJobCode(jobNumber),
    p_po_number: poNumber.trim(),
  } as never);
  if (error) throw new Error(error.message);
}

/**
 * Resolve PO for a material order PDF: use override if provided, otherwise allocate next.
 */
export async function resolveMaterialOrderPo(input: {
  jobNumber: string;
  overridePo?: string;
}): Promise<string> {
  const override = input.overridePo?.trim() ?? "";
  if (override) {
    await ensureMaterialOrderPoSequencePast(input.jobNumber, override);
    return override;
  }
  return allocateNextMaterialOrderPo(input.jobNumber);
}

export async function recordMaterialOrderPo(input: {
  projectId: string;
  jobNumber: string;
  jobName: string;
  poNumber: string;
  scope: MaterialOrderPoScope;
  vendorLabel?: string;
  deliveryAddress?: string;
  createdBy?: string | null;
  createdByName?: string;
  orderedItems?: MaterialOrderPoItem[];
}): Promise<string> {
  const poNumber = input.poNumber.trim();
  if (!poNumber) throw new Error("PO number is required.");
  const orderedItems = parseMaterialOrderPoItems(input.orderedItems ?? []);

  const { data: existing, error: existingErr } = await supabase
    .from("jobflow_material_order_pos" as never)
    .select("id")
    .eq("po_number" as never, poNumber)
    .maybeSingle();
  if (existingErr) throw new Error(existingErr.message);
  const existingId = (existing as { id?: string } | null)?.id;
  if (existingId) {
    if (orderedItems.length) {
      const { error: updateErr } = await supabase
        .from("jobflow_material_order_pos" as never)
        .update({ ordered_items: orderedItems } as never)
        .eq("id" as never, existingId);
      if (updateErr) throw new Error(updateErr.message);
    }
    return String(existingId);
  }

  const { data, error } = await supabase
    .from("jobflow_material_order_pos" as never)
    .insert({
      project_id: input.projectId,
      job_number: input.jobNumber.trim(),
      job_name: input.jobName.trim(),
      po_number: poNumber,
      scope: input.scope,
      vendor_label: input.vendorLabel?.trim() ?? "",
      delivery_address: input.deliveryAddress?.trim() ?? "",
      created_by: input.createdBy ?? null,
      created_by_name: input.createdByName?.trim() ?? "",
      ordered_items: orderedItems,
    } as never)
    .select("id")
    .single();

  if (error) throw new Error(error.message);
  return String((data as { id: string }).id);
}

export async function listMaterialOrderPosForJobs(
  jobNumbers: string[],
): Promise<MaterialOrderPoRow[]> {
  const codes = new Set(
    jobNumbers.map((n) => normalizeJobCode(n)).filter((c) => c && c !== "JOB"),
  );
  if (!codes.size) return [];

  const { data, error } = await supabase
    .from("jobflow_material_order_pos" as never)
    .select(MATERIAL_ORDER_PO_SELECT)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  return ((data ?? []) as MaterialOrderPoDbRow[])
    .filter((row) => codes.has(normalizeJobCode(String(row.job_number ?? ""))))
    .map(mapMaterialOrderPoRow);
}

export type MaterialOrderPoView = MaterialOrderPoRow & {
  itemsFromCurrentOrder: boolean;
};

export async function getMaterialOrderPoView(id: string): Promise<MaterialOrderPoView> {
  const poId = id.trim();
  if (!poId) throw new Error("PO is required.");

  const { data, error } = await supabase
    .from("jobflow_material_order_pos" as never)
    .select(MATERIAL_ORDER_PO_SELECT)
    .eq("id" as never, poId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Could not load this PO.");

  const row = mapMaterialOrderPoRow(data as MaterialOrderPoDbRow);
  if (row.orderedItems.length) return { ...row, itemsFromCurrentOrder: false };

  const reconstructed = await reconstructMaterialOrderPoItems(row);
  return {
    ...row,
    orderedItems: reconstructed,
    itemsFromCurrentOrder: reconstructed.length > 0,
  };
}

async function reconstructMaterialOrderPoItems(row: MaterialOrderPoRow): Promise<MaterialOrderPoItem[]> {
  const [{ data, error }, { data: siblingRows, error: siblingErr }] = await Promise.all([
    supabase.from("projects").select("data").eq("id", row.projectId).maybeSingle(),
    supabase
      .from("jobflow_material_order_pos" as never)
      .select("id, created_at")
      .eq("project_id" as never, row.projectId)
      .eq("scope" as never, row.scope)
      .order("created_at", { ascending: false }),
  ]);
  if (error) throw new Error(error.message);
  if (siblingErr) throw new Error(siblingErr.message);
  const trade = parseProjectTradeData((data as { data?: unknown } | null)?.data as never);
  const poDate = localDateKey(row.createdAt);

  const siblings = ((siblingRows ?? []) as Array<{ id?: string; created_at?: string }>).map((sibling) => ({
    id: String(sibling.id ?? ""),
    createdAt: String(sibling.created_at ?? ""),
  }));
  const newestId = siblings[0]?.id ?? row.id;
  const previous = siblings.find((sibling) => sibling.id !== row.id && sibling.createdAt < row.createdAt);
  const previousPoDate = previous ? localDateKey(previous.createdAt) : "";
  const isNewest = newestId === row.id;

  if (row.scope === "frp") return reconstructFrpItems(trade.frp_submittal?.items ?? []);
  if (row.scope === "fwp") return reconstructTrackItems(trade.track_submittal?.items ?? []);
  return reconstructTrackerItems(trade.wc_tracker_lines ?? [], row.scope, poDate, previousPoDate, isNewest);
}

export type MaterialOrderPoHistoryEntry = {
  poNumber: string;
  scope: MaterialOrderPoScope;
  vendorLabel: string;
  deliveryAddress: string;
  createdAt: string;
};

/** Unique POs for a project (newest first) — for regenerating order PDFs. */
export async function listMaterialOrderPoHistoryForProject(
  projectId: string,
): Promise<MaterialOrderPoHistoryEntry[]> {
  const id = projectId.trim();
  if (!id) return [];

  const { data, error } = await supabase
    .from("jobflow_material_order_pos" as never)
    .select("po_number, scope, vendor_label, delivery_address, created_at")
    .eq("project_id" as never, id)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  const seen = new Set<string>();
  const out: MaterialOrderPoHistoryEntry[] = [];
  for (const row of (data ?? []) as Array<{
    po_number?: string;
    scope?: MaterialOrderPoScope;
    vendor_label?: string;
    delivery_address?: string;
    created_at?: string;
  }>) {
    const poNumber = String(row.po_number ?? "").trim();
    if (!poNumber || seen.has(poNumber)) continue;
    seen.add(poNumber);
    out.push({
      poNumber,
      scope: row.scope ?? "wallcovering",
      vendorLabel: String(row.vendor_label ?? "").trim(),
      deliveryAddress: String(row.delivery_address ?? "").trim(),
      createdAt: String(row.created_at ?? ""),
    });
  }
  return out;
}

export async function updateMaterialOrderPoTracking(
  id: string,
  patch: { receivedField?: boolean; completed?: boolean },
): Promise<void> {
  const body: Record<string, unknown> = {
    tracking_updated_at: new Date().toISOString(),
  };
  if (patch.receivedField !== undefined) body.received_field = patch.receivedField;
  if (patch.completed !== undefined) body.completed = patch.completed;

  const { error } = await supabase
    .from("jobflow_material_order_pos" as never)
    .update(body as never)
    .eq("id" as never, id);
  if (error) throw new Error(error.message);
}

export function materialOrderScopeLabel(scope: MaterialOrderPoScope): string {
  switch (scope) {
    case "wallcovering":
      return "Wallcovering";
    case "frp":
      return "FRP";
    case "fwp":
      return "FWP";
    case "paint":
      return "Paint";
  }
}
