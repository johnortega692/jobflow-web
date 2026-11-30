import { authFetch } from "./apiAuth";
import { supabase } from "./supabase";
import {
  normalizeGrantableSettingsTabs,
  type GrantableSettingsTabId,
} from "../config/settingsTabs";

export type PendingUser = {
  userId: string;
  email: string;
  createdAt: string;
};

export type ApprovedUser = {
  userId: string;
  email: string;
  jobRole: string;
  approvedAt: string;
  appRole: "admin" | "user";
  settingsTabs: GrantableSettingsTabId[] | null;
};

type PendingUserRow = {
  user_id: string;
  email: string | null;
  created_at: string | null;
};

type ApprovedUserRow = {
  user_id: string;
  email: string | null;
  job_role: string | null;
  approved_at: string | null;
  app_role: string | null;
  settings_tabs: string[] | null;
};

export async function loadPendingUsers(): Promise<{ users: PendingUser[]; error: string | null }> {
  const { data, error } = await supabase.rpc("list_pending_users");
  if (error) return { users: [], error: error.message };
  const rows = (data ?? []) as PendingUserRow[];
  const users = rows.map((row) => ({
    userId: row.user_id,
    email: row.email ?? "",
    createdAt: row.created_at ?? "",
  }));
  return { users, error: null };
}

export async function approveUser(userId: string): Promise<string | null> {
  const { error } = await supabase.rpc("approve_user", { target_user_id: userId } as never);
  return error?.message ?? null;
}

export async function rejectUser(userId: string): Promise<string | null> {
  const { error } = await supabase.rpc("reject_user", { target_user_id: userId } as never);
  return error?.message ?? null;
}

export async function loadApprovedUsers(): Promise<{ users: ApprovedUser[]; error: string | null }> {
  const { data, error } = await supabase.rpc("list_approved_users");
  if (error) return { users: [], error: error.message };
  const rows = (data ?? []) as ApprovedUserRow[];
  const users = rows.map((row) => ({
    userId: row.user_id,
    email: row.email ?? "",
    jobRole: row.job_role ?? "",
    approvedAt: row.approved_at ?? "",
    appRole: row.app_role === "admin" ? ("admin" as const) : ("user" as const),
    settingsTabs: normalizeGrantableSettingsTabs(row.settings_tabs),
  }));
  return { users, error: null };
}

export async function setUserJobRole(userId: string, jobRole: string): Promise<string | null> {
  const { error } = await supabase.rpc("admin_set_user_job_role", {
    target_user_id: userId,
    p_job_role: jobRole,
  } as never);
  return error?.message ?? null;
}

export async function setUserSettingsTabs(
  userId: string,
  tabs: readonly GrantableSettingsTabId[],
): Promise<string | null> {
  const { error } = await supabase.rpc("admin_set_user_settings_tabs", {
    target_user_id: userId,
    p_settings_tabs: [...tabs],
  } as never);
  return error?.message ?? null;
}

export async function createOfficeUser(email: string, password: string): Promise<string | null> {
  const res = await authFetch("/api/create-office-user", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) return body.error ?? "Could not create that account.";
  return null;
}

export async function setUserAppRole(userId: string, isAdmin: boolean): Promise<string | null> {
  const { error } = await supabase.rpc("admin_set_user_app_role", {
    target_user_id: userId,
    p_is_admin: isAdmin,
  } as never);
  return error?.message ?? null;
}
