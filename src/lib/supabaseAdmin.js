import { createClient } from "@supabase/supabase-js";
function readSupabaseUrl() {
    return (process.env.VITE_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "").trim();
}
function readServiceRoleKey() {
    return (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
}
export function isSupabaseAdminConfigured() {
    return Boolean(readSupabaseUrl() && readServiceRoleKey());
}
let cached = null;
/** Service-role client for server cron jobs only. Never expose the key to the browser. */
export function getSupabaseAdmin() {
    const url = readSupabaseUrl();
    const key = readServiceRoleKey();
    if (!url || !key) {
        throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY or VITE_SUPABASE_URL for tracker email cron.");
    }
    if (!cached)
        cached = createClient(url, key, { auth: { persistSession: false } });
    return cached;
}
