import { lastMinOrderHasPaint } from "./paintEstimates";
import { supabase } from "./supabase";

import type { FieldToolsOrder, FieldToolsOrderType } from "../types/fieldToolsOrder";
import { poOrderedItemLabels } from "./fieldToolsOrderView";
import {
  listMaterialOrderPosForJobs,
  materialOrderPoItemLabel,
  materialOrderScopeLabel,
  updateMaterialOrderPoTracking,
} from "./materialOrderPo";

export type FieldToolsPoDispatchRow = {
  dispatchId: string;
  poNumber: string;
  dispatchType: string;
  orderId: string;
  orderType: FieldToolsOrderType | "material_order";
  source: "field_tools" | "jobflow_material";
  jobNumber: string;
  jobName: string;
  contractLabel: string;
  submittedBy: string;
  dateNeeded: string | null;
  submittedAt: string;
  vendorLabel: string;
  emailStatus: string;
  receivedField: boolean;
  completed: boolean;
  /** Store receipt photos uploaded in Field Tools for this order. */
  hasReceipt: boolean;
  /** Paper receipt dropped off at the office, in place of a photo. */
  paperReceiptAt: string | null;
  paperReceiptBy: string;
  /** Last-Min receipt already has paint gallons for the estimate. */
  paintEntered: boolean;
  /** What this PO ordered, one line per item. */
  orderedItems: string[];
  /** Last-Min total submitted with the order. Blank for other orders. */
  lastMinPlaced: string;
  /** Last-Min invoice total. Blank for other orders. */
  lastMinAmount: string;
};

type DispatchRecord = {
  id: string;
  po_number: string;
  dispatch_type: string;
  to_email: string;
  email_status: string;
  created_at: string;
  received_field: boolean;
  completed: boolean;
  order: {
    id: string;
    job_number: string;
    job_name: string;
    order_type: FieldToolsOrderType;
    submitted_by_name: string;
    date_needed: string | null;
    created_at: string;
    payload: Record<string, unknown>;
    paper_receipt_at: string | null;
    paper_receipt_by: string | null;
  };
};

export function normalizeFieldToolsJobCode(jobNumber: string): string {
  const trimmed = jobNumber.trim();
  const first = trimmed.split(/\s+/)[0] ?? "";
  return first || "JOB";
}

function vendorFromOrder(
  payload: Record<string, unknown>,
  dispatchType: string,
  poNumber: string,
  poNumbersOnOrder: string[],
): string {
  const paint = String(payload.vendor ?? "").trim();
  const sundries = String(payload.sundriesVendor ?? "").trim();
  const separate = Boolean(payload.separateSundriesVendor);

  if (separate && sundries && poNumbersOnOrder.length > 1) {
    const sundriesPo = poNumbersOnOrder[poNumbersOnOrder.length - 1];
    if (poNumber === sundriesPo) return sundries;
    return paint || sundries;
  }

  if (dispatchType === "last_min") {
    return String(payload.storeName ?? "").trim() || paint || sundries;
  }

  if (dispatchType === "job_scope_kit" || dispatchType === "material") {
    return paint || sundries;
  }

  return paint || String(payload.rentalVendor ?? "").trim() || "";
}

function dispatchTypeLabel(type: string): string {
  switch (type) {
    case "material":
      return "Material";
    case "job_scope_kit":
      return "Scope kit";
    case "wallcovering":
      return materialOrderScopeLabel("wallcovering");
    case "frp":
      return materialOrderScopeLabel("frp");
    case "fwp":
      return materialOrderScopeLabel("fwp");
    case "last_min":
      return "Last-Min";
    case "haul_off":
      return "Haul Out";
    default:
      return type.replace(/_/g, " ");
  }
}

function orderTypeLabel(type: string): string {
  if (type === "job_scope_kit") return "Job Scope Kit";
  if (type === "last_min") return "Last-Min";
  if (type === "haul_off") return "Haul Out";
  if (type === "pm_order") return "PM Order";
  if (type === "material_order") return "Material order";
  return "Field Request";
}

export function formatPoOrderMeta(row: FieldToolsPoDispatchRow): string {
  return `${orderTypeLabel(row.orderType)} · ${dispatchTypeLabel(row.dispatchType)}`;
}

export async function listPoDispatchesForJob(jobNumber: string): Promise<FieldToolsPoDispatchRow[]> {
  return listPoDispatchesForJobs([{ jobNumber, contractLabel: "Paint" }]);
}

export type PoJobLookup = {
  jobNumber: string;
  contractLabel: string;
};

export async function listPoDispatchesForJobs(lookups: PoJobLookup[]): Promise<FieldToolsPoDispatchRow[]> {
  const labelByCode = new Map<string, string>();
  for (const lookup of lookups) {
    const code = normalizeFieldToolsJobCode(lookup.jobNumber);
    if (!code || code === "JOB") continue;
    if (!labelByCode.has(code)) labelByCode.set(code, lookup.contractLabel);
  }
  if (!labelByCode.size) return [];

  const jobCodes = new Set(labelByCode.keys());

  const { data, error } = await supabase
    .from("field_tools_order_dispatches")
    .select(
      `
      id,
      po_number,
      dispatch_type,
      to_email,
      email_status,
      created_at,
      received_field,
      completed,
      order:field_tools_orders!inner (
        id,
        job_number,
        job_name,
        order_type,
        submitted_by_name,
        date_needed,
        created_at,
        payload,
        paper_receipt_at,
        paper_receipt_by
      )
    `,
    )
    .neq("po_number", "")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as unknown as DispatchRecord[];
  const matched = rows.filter((row) => jobCodes.has(normalizeFieldToolsJobCode(row.order.job_number)));
  const receiptOrderIds = await orderIdsWithReceipts([...new Set(matched.map((row) => row.order.id))]);
  const byOrder = new Map<string, string[]>();

  for (const row of rows) {
    if (!byOrder.has(row.order.id)) byOrder.set(row.order.id, []);
    byOrder.get(row.order.id)!.push(row.po_number);
  }

  const fieldRows: FieldToolsPoDispatchRow[] = matched.map((row) => {
      const payload =
        row.order.payload && typeof row.order.payload === "object" && !Array.isArray(row.order.payload)
          ? row.order.payload
          : {};
      const poNumbersOnOrder = byOrder.get(row.order.id) ?? [row.po_number];
      const jobCode = normalizeFieldToolsJobCode(row.order.job_number);
      const vendorLabel = vendorFromOrder(payload, row.dispatch_type, row.po_number, poNumbersOnOrder) || row.to_email;

      return {
        dispatchId: row.id,
        poNumber: row.po_number,
        dispatchType: row.dispatch_type,
        orderId: row.order.id,
        orderType: row.order.order_type,
        source: "field_tools" as const,
        jobNumber: row.order.job_number,
        jobName: row.order.job_name,
        contractLabel: labelByCode.get(jobCode) ?? "—",
        submittedBy: row.order.submitted_by_name,
        dateNeeded: row.order.date_needed,
        submittedAt: row.order.created_at,
        vendorLabel,
        emailStatus: row.email_status,
        receivedField: row.received_field,
        completed: row.completed,
        hasReceipt: receiptOrderIds.has(row.order.id),
        paperReceiptAt: row.order.paper_receipt_at ?? null,
        paperReceiptBy: row.order.paper_receipt_by ?? "",
        paintEntered: row.order.order_type === "last_min" && lastMinOrderHasPaint(payload),
        orderedItems: poOrderedItemLabels(payload, row.order.order_type, row.dispatch_type, vendorLabel),
        lastMinPlaced: row.order.order_type === "last_min" ? lastMinPlacedAmountText(payload) : "",
        lastMinAmount: row.order.order_type === "last_min" ? lastMinAmountText(payload) : "",
      };
    });

  const materialRows: FieldToolsPoDispatchRow[] = (
    await listMaterialOrderPosForJobs([...jobCodes])
  ).map((row) => {
    const jobCode = normalizeFieldToolsJobCode(row.jobNumber);
    return {
      dispatchId: row.id,
      poNumber: row.poNumber,
      dispatchType: row.scope,
      orderId: row.id,
      orderType: "material_order" as const,
      source: "jobflow_material" as const,
      jobNumber: row.jobNumber,
      jobName: row.jobName,
      contractLabel: labelByCode.get(jobCode) ?? "—",
      submittedBy: row.createdByName,
      dateNeeded: null,
      submittedAt: row.createdAt,
      vendorLabel: row.vendorLabel,
      emailStatus: "sent",
      receivedField: row.receivedField,
      completed: row.completed,
      hasReceipt: false,
      paperReceiptAt: null,
      paperReceiptBy: "",
      paintEntered: false,
      orderedItems: row.orderedItems.length
        ? row.orderedItems.map(materialOrderPoItemLabel)
        : [materialOrderScopeLabel(row.scope)],
      lastMinPlaced: "",
      lastMinAmount: "",
    };
  });

  return [...fieldRows, ...materialRows].sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  );
}

export type OrderReceiptImage = {
  id: string;
  url: string;
  uploadedBy: string;
  createdAt: string;
};

async function orderIdsWithReceipts(orderIds: string[]): Promise<Set<string>> {
  if (!orderIds.length) return new Set();
  const { data, error } = await supabase
    .from("field_tools_order_receipts")
    .select("order_id")
    .in("order_id", orderIds);
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((row) => String((row as { order_id: string }).order_id)));
}

const RECEIPT_BUCKET = "field-tools-receipts";

export async function listOrderReceiptImages(orderId: string): Promise<OrderReceiptImage[]> {
  const { data, error } = await supabase
    .from("field_tools_order_receipts")
    .select("id, storage_path, uploaded_by_name, created_at")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as Array<{
    id: string;
    storage_path: string;
    uploaded_by_name: string;
    created_at: string;
  }>;
  const images: OrderReceiptImage[] = [];
  for (const row of rows) {
    const signed = await supabase.storage.from(RECEIPT_BUCKET).createSignedUrl(row.storage_path, 60 * 30);
    if (signed.error || !signed.data?.signedUrl) {
      throw new Error(signed.error?.message || "Could not open the receipt photo.");
    }
    images.push({
      id: row.id,
      url: signed.data.signedUrl,
      uploadedBy: row.uploaded_by_name?.trim() ?? "",
      createdAt: row.created_at,
    });
  }
  return images;
}

export async function deleteOrderReceiptImage(receiptId: string): Promise<void> {
  const { error } = await supabase.rpc("delete_field_tools_order_receipt" as never, {
    p_receipt_id: receiptId,
  } as never);
  if (error) throw new Error(error.message);
}

/** Mark or clear "paper receipt at office" so the order stops asking for a receipt photo. */
export async function setOrderPaperReceipt(
  orderId: string,
  onFile: boolean,
): Promise<{ paperReceiptAt: string | null; paperReceiptBy: string }> {
  const { data, error } = await supabase.rpc("jobflow_set_order_paper_receipt" as never, {
    p_order_id: orderId,
    p_on_file: onFile,
  } as never);
  if (error) throw new Error(error.message);
  const result = (data ?? {}) as { paper_receipt_at?: string | null; paper_receipt_by?: string | null };
  return { paperReceiptAt: result.paper_receipt_at ?? null, paperReceiptBy: result.paper_receipt_by ?? "" };
}

export async function getFieldToolsOrder(orderId: string): Promise<FieldToolsOrder | null> {
  const { data, error } = await supabase
    .from("field_tools_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  const row = data as Record<string, unknown>;
  const payload =
    row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : {};

  return {
    id: String(row.id),
    job_number: String(row.job_number ?? ""),
    job_name: String(row.job_name ?? ""),
    po_number: String(row.po_number ?? ""),
    order_type: row.order_type as FieldToolsOrder["order_type"],
    phase: String(row.phase ?? ""),
    submitted_by_name: String(row.submitted_by_name ?? ""),
    submitted_by_email: String(row.submitted_by_email ?? ""),
    crew_kit: String(row.crew_kit ?? ""),
    crew_count: Number(row.crew_count ?? 0),
    site_contact: String(row.site_contact ?? ""),
    notes: String(row.notes ?? ""),
    delivery_type: String(row.delivery_type ?? ""),
    date_needed: row.date_needed ? String(row.date_needed) : null,
    scopes: row.scopes,
    materials: row.materials,
    paint: row.paint,
    payload,
    status: String(row.status ?? ""),
    email_status: row.email_status ? String(row.email_status) : undefined,
    created_at: String(row.created_at ?? ""),
  };
}

export async function updatePoDispatchTracking(
  dispatchId: string,
  patch: { receivedField?: boolean; completed?: boolean },
  source: "field_tools" | "jobflow_material" = "field_tools",
): Promise<void> {
  if (source === "jobflow_material") {
    await updateMaterialOrderPoTracking(dispatchId, patch);
    return;
  }

  const body: Record<string, unknown> = {
    tracking_updated_at: new Date().toISOString(),
  };
  if (patch.receivedField !== undefined) body.received_field = patch.receivedField;
  if (patch.completed !== undefined) body.completed = patch.completed;

  const { error } = await supabase
    .from("field_tools_order_dispatches")
    .update(body as never)
    .eq("id", dispatchId);
  if (error) throw new Error(error.message);
}

/** Blank is invalid. Zero clears the receipt from the material budget. */
export function parseLastMinAmount(text: string): number | null {
  const cleaned = text.trim().replace(/[$,\s]/g, "");
  if (!/^[0-9]+(\.[0-9]{1,2})?$/.test(cleaned)) return null;
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0 || value > 999999.99) return null;
  return Math.round(value * 100) / 100;
}

export function lastMinAmountText(payload: Record<string, unknown> | null | undefined): string {
  const raw = typeof payload?.amount === "string" ? payload.amount : "";
  const parsed = parseLastMinAmount(raw);
  return parsed == null ? raw.replace(/[$,\s]/g, "") : parsed.toFixed(2);
}

/** The total submitted with the order. Stays put after the invoice amount is updated. */
export function lastMinPlacedAmountText(payload: Record<string, unknown> | null | undefined): string {
  const raw = typeof payload?.placedAmount === "string" ? payload.placedAmount : "";
  const parsed = parseLastMinAmount(raw);
  if (parsed != null) return parsed.toFixed(2);
  return lastMinAmountText(payload);
}

export type FieldOrderMoney = {
  orderId: string;
  placed: number;
  invoice: number | null;
  unpriced: number;
};

/** Catalog total, with sales tax, for each field request and PM order on a job. */
export async function listFieldOrderTotals(jobNumber: string): Promise<FieldOrderMoney[]> {
  const job = jobNumber.trim();
  if (!job) return [];
  const { data, error } = await supabase.rpc(
    "jobflow_field_order_totals" as never,
    { p_job_number: job } as never,
  );
  if (error) throw new Error(error.message);
  const result = (data ?? {}) as { ok?: boolean; error?: string; orders?: unknown };
  if (!result.ok) throw new Error(result.error ?? "Could not load order totals.");
  if (!Array.isArray(result.orders)) return [];
  return result.orders.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const record = row as { order_id?: unknown; placed?: unknown; invoice?: unknown; unpriced?: unknown };
    const orderId = typeof record.order_id === "string" ? record.order_id : "";
    const placed = Number(record.placed);
    if (!orderId || !Number.isFinite(placed)) return [];
    const invoiceNumber = record.invoice == null ? null : Number(record.invoice);
    const unpriced = Number(record.unpriced);
    return [{
      orderId,
      placed,
      invoice: invoiceNumber != null && Number.isFinite(invoiceNumber) ? invoiceNumber : null,
      unpriced: Number.isFinite(unpriced) ? unpriced : 0,
    }];
  });
}

export async function saveFieldOrderInvoice(orderId: string, amount: number): Promise<string> {
  const { data, error } = await supabase.rpc(
    "jobflow_set_field_order_invoice" as never,
    { p_order_id: orderId, p_amount: amount } as never,
  );
  if (error) throw new Error(error.message);
  const result = (data ?? {}) as { ok?: boolean; error?: string; amount?: unknown };
  if (!result.ok) throw new Error(result.error ?? "Could not save the invoice.");
  return typeof result.amount === "string" ? result.amount : amount.toFixed(2);
}

export async function saveLastMinAmount(orderId: string, amount: number): Promise<string> {
  const { data, error } = await supabase.rpc(
    "jobflow_set_last_min_amount" as never,
    { p_order_id: orderId, p_amount: amount } as never,
  );
  if (error) throw new Error(error.message);
  const result = (data ?? {}) as { ok?: boolean; error?: string; amount?: unknown };
  if (!result.ok) throw new Error(result.error ?? "Could not save the total.");
  return typeof result.amount === "string" ? result.amount : amount.toFixed(2);
}
