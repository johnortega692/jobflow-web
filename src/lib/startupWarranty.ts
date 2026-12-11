import { fieldViewRpcAuthArgs, loadFieldViewSession, noteFieldViewSessionFailure } from "./fieldViewAuth.js";
import { parseProjectDataBlob } from "./jobInfo.js";
import { commitProjectUpdate, resolveActivityUser } from "./projectActivity.js";
import { parseStartupItems, patchWarrantyItem } from "./projectStartupItems.js";
import { supabase } from "./supabase.js";

export type WarrantySavePatch = {
  dueDate: string | null;
  complete: boolean;
};

function warrantySummary(patch: WarrantySavePatch): string {
  if (patch.complete) return "Warranty marked completed";
  if (patch.dueDate) return "Warranty timer set";
  return "Warranty returned to standby";
}

/** Save the warranty timer or completed check. Field sessions use a narrow database update. */
export async function saveStartupWarranty(projectId: string, patch: WarrantySavePatch): Promise<string | null> {
  const actor = await resolveActivityUser();
  const { data: authData } = await supabase.auth.getUser();
  const summary = warrantySummary(patch);

  if (!authData.user?.id) {
    const { error } = await supabase.rpc("field_view_save_startup_warranty" as never, {
      p_project_id: projectId,
      p_due_date: patch.dueDate ?? "",
      p_complete: patch.complete,
      p_user_name: actor.userName,
      ...fieldViewRpcAuthArgs(loadFieldViewSession()),
    } as never);
    if (error?.message) noteFieldViewSessionFailure(error.message);
    return error?.message ?? null;
  }

  const { data: row, error: loadErr } = await supabase.from("projects").select("data").eq("id", projectId).single();
  if (loadErr) return loadErr.message;
  const blob = parseProjectDataBlob(row?.data);
  const next = patchWarrantyItem(parseStartupItems(blob.startup_items, blob.startup_optional), patch, actor.userName);
  return commitProjectUpdate({
    projectId,
    mergeData: { startup_items: next },
    activity: { action: "startup_checklist_updated", summary },
    user: actor,
  });
}
