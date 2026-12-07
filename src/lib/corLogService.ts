import type { Database } from "../types/database.js";
import { logProjectActivityEvent } from "./projectActivity.js";
import {
  corLogStatusLabel,
  corSit,
  formatCorNumber,
  isCorOutcome,
  isCorStage,
  nextCorSequence,
  type CorOutcome,
  type CorRow,
  type CorSaveFields,
  type CorStage,
} from "./corLog.js";
import type { ParsedCorExcel } from "./corExcel.js";
import { supabase } from "./supabase.js";

type CorRecord = Database["public"]["Tables"]["change_order_requests"]["Row"];

function money(value: number | null): number | null {
  if (value == null) return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

function mapRow(record: CorRecord): CorRow {
  const stage: CorStage = isCorStage(record.where_it_sits) ? record.where_it_sits : "pricing";
  const outcome: CorOutcome | null = record.outcome && isCorOutcome(record.outcome) ? record.outcome : null;
  return {
    id: record.id,
    projectId: record.project_id,
    sequence: record.sequence,
    corNumber: record.cor_number,
    description: record.description,
    area: record.area,
    amountRequested: money(record.amount_requested),
    hours: money(record.hours),
    dateSent: record.date_sent,
    stage,
    outcome,
    coNumber: record.co_number,
    approvedAmount: money(record.approved_amount),
    approvalDate: record.approval_date,
    stopClearedAt: record.stop_cleared_at,
    isTag: record.is_tag,
    updatedAt: record.updated_at,
  };
}

/** Pending COR log rows per job. Approved and rejected rows are not counted. */
export async function listPendingCorCounts(): Promise<Map<string, number>> {
  const { data, error } = await supabase.from("change_order_requests").select("project_id, outcome");
  if (error) throw new Error(error.message);
  const counts = new Map<string, number>();
  for (const row of data ?? []) {
    const outcome = row.outcome && isCorOutcome(row.outcome) ? row.outcome : null;
    if (corSit({ outcome }) !== "pending") continue;
    counts.set(row.project_id, (counts.get(row.project_id) ?? 0) + 1);
  }
  return counts;
}

export async function listCors(projectId: string): Promise<CorRow[]> {
  const { data, error } = await supabase
    .from("change_order_requests")
    .select("*")
    .eq("project_id", projectId)
    .order("sequence", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map(mapRow);
}

export async function addCor(projectId: string, sequences: number[], attempt = 0): Promise<CorRow> {
  const sequence = nextCorSequence(sequences);
  if (sequence > 999) throw new Error("COR numbers stop at COR999.");
  const corNumber = formatCorNumber(sequence);
  const { data, error } = await supabase
    .from("change_order_requests")
    .insert({
      project_id: projectId,
      sequence,
      cor_number: corNumber,
    })
    .select("*")
    .single();
  if (error?.code === "23505" && attempt < 2) {
    const latest = await listCors(projectId);
    return addCor(projectId, latest.map((row) => row.sequence), attempt + 1);
  }
  if (error) throw new Error(error.message);
  const row = mapRow(data);
  await logProjectActivityEvent({
    projectId,
    action: "cor_log_added",
    summary: `${row.corNumber} added`,
  });
  return row;
}

export async function saveCor(projectId: string, id: string, corNumber: string, fields: CorSaveFields): Promise<CorRow> {
  const { data, error } = await supabase
    .from("change_order_requests")
    .update(fields)
    .eq("id", id)
    .eq("project_id", projectId)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  const row = mapRow(data);
  const decision = corLogStatusLabel(row);
  const co = row.coNumber ? ` · ${row.coNumber}` : "";
  await logProjectActivityEvent({
    projectId,
    action: "cor_log_updated",
    summary: `${corNumber} ${decision}${co}`,
  });
  return row;
}

/** Add the COR number from an Excel file, or refresh its text when that number is already on the log. */
export async function importParsedCor(
  projectId: string,
  existing: CorRow | undefined,
  parsed: ParsedCorExcel,
): Promise<CorRow> {
  if (existing) {
    const { data, error } = await supabase
      .from("change_order_requests")
      .update({
        description: parsed.description,
        date_sent: parsed.dateSent ?? existing.dateSent,
        amount_requested: parsed.amountRequested ?? existing.amountRequested,
        hours: parsed.hours ?? existing.hours,
      })
      .eq("id", existing.id)
      .eq("project_id", projectId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    const row = mapRow(data);
    await logProjectActivityEvent({
      projectId,
      action: "cor_log_updated",
      summary: `${row.corNumber} updated from Excel`,
    });
    return row;
  }

  const { data, error } = await supabase
    .from("change_order_requests")
    .insert({
      project_id: projectId,
      sequence: parsed.sequence,
      cor_number: parsed.corNumber,
      description: parsed.description,
      date_sent: parsed.dateSent,
      amount_requested: parsed.amountRequested,
      hours: parsed.hours,
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  const row = mapRow(data);
  await logProjectActivityEvent({
    projectId,
    action: "cor_log_added",
    summary: `${row.corNumber} added from Excel`,
  });
  return row;
}

export async function deleteCor(projectId: string, id: string, corNumber: string): Promise<void> {
  const { error } = await supabase.from("change_order_requests").delete().eq("id", id).eq("project_id", projectId);
  if (error) throw new Error(error.message);
  await logProjectActivityEvent({
    projectId,
    action: "cor_log_deleted",
    summary: `${corNumber} deleted`,
  });
}
