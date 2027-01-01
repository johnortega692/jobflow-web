import { authFetch } from "./apiAuth";
import { supabase } from "./supabase";
import { normalizeGrantableSettingsTabs, } from "../config/settingsTabs";
export async function loadPendingUsers() {
    const { data, error } = await supabase.rpc("list_pending_users");
    if (error)
        return { users: [], error: error.message };
    const rows = (data ?? []);
    const users = rows.map((row) => ({
        userId: row.user_id,
        email: row.email ?? "",
        createdAt: row.created_at ?? "",
    }));
    return { users, error: null };
}
export async function approveUser(userId) {
    const { error } = await supabase.rpc("approve_user", { target_user_id: userId });
    return error?.message ?? null;
}
export async function rejectUser(userId) {
    const { error } = await supabase.rpc("reject_user", { target_user_id: userId });
    return error?.message ?? null;
}
export async function loadApprovedUsers() {
    const { data, error } = await supabase.rpc("list_approved_users");
    if (error)
        return { users: [], error: error.message };
    const rows = (data ?? []);
    const users = rows.map((row) => ({
        userId: row.user_id,
        email: row.email ?? "",
        jobRole: row.job_role ?? "",
        approvedAt: row.approved_at ?? "",
        appRole: row.app_role === "admin" ? "admin" : "user",
        settingsTabs: normalizeGrantableSettingsTabs(row.settings_tabs),
    }));
    return { users, error: null };
}
export async function setUserJobRole(userId, jobRole) {
    const { error } = await supabase.rpc("admin_set_user_job_role", {
        target_user_id: userId,
        p_job_role: jobRole,
    });
    return error?.message ?? null;
}
export async function setUserSettingsTabs(userId, tabs) {
    const { error } = await supabase.rpc("admin_set_user_settings_tabs", {
        target_user_id: userId,
        p_settings_tabs: [...tabs],
    });
    return error?.message ?? null;
}
export async function createOfficeUser(email, password) {
    const res = await authFetch("/api/create-office-user", {
        method: "POST",
        body: JSON.stringify({ email, password }),
    });
    const body = (await res.json().catch(() => ({})));
    if (!res.ok)
        return body.error ?? "Could not create that account.";
    return null;
}
export async function setUserAppRole(userId, isAdmin) {
    const { error } = await supabase.rpc("admin_set_user_app_role", {
        target_user_id: userId,
        p_is_admin: isAdmin,
    });
    return error?.message ?? null;
}
