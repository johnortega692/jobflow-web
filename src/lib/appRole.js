import { supabase } from "./supabase";
import { normalizeGrantableSettingsTabs, } from "../config/settingsTabs";
export async function loadUserProfileAuth(userId) {
    const { data, error } = await supabase
        .from("profiles")
        .select("app_role, approved_at, job_role, settings_tabs")
        .eq("id", userId)
        .maybeSingle();
    const row = data;
    if (error || !row) {
        return {
            appRole: "user",
            isApproved: false,
            approvedAt: null,
            jobRole: "",
            settingsTabAccess: null,
        };
    }
    return {
        appRole: row.app_role === "admin" ? "admin" : "user",
        isApproved: Boolean(row.approved_at),
        approvedAt: row.approved_at ?? null,
        jobRole: typeof row.job_role === "string" ? row.job_role.trim().toLowerCase() : "",
        settingsTabAccess: normalizeGrantableSettingsTabs(row.settings_tabs),
    };
}
/** @deprecated Use loadUserProfileAuth */
export async function loadAppRole(userId) {
    const profile = await loadUserProfileAuth(userId);
    return profile.appRole;
}
export function isAppAdmin(role) {
    return role === "admin";
}
