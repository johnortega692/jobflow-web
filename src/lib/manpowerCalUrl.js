import { supabase } from "./supabase";
import { loadFieldViewSession, noteFieldViewSessionFailure, } from "./fieldViewAuth";
const MANPOWER_CAL_URL = import.meta.env.VITE_MANPOWER_CAL_URL?.trim() ||
    (import.meta.env.DEV ? "http://localhost:5174" : "https://manpower.ortegabuilt.com");
export function manpowerCalUrl() {
    return MANPOWER_CAL_URL;
}
async function createManpowerHandoffHash(session) {
    const { data, error } = await supabase.rpc("field_tools_create_handoff_code", {
        p_caller_id: session.profileId,
        p_session_token: session.sessionToken.trim(),
        p_purpose: "manpower",
    });
    if (error)
        noteFieldViewSessionFailure(error.message);
    const result = data;
    if (result?.error)
        noteFieldViewSessionFailure(result.error);
    if (error || !result?.ok || !result.code)
        return null;
    const params = new URLSearchParams();
    params.set("fp", session.profileId);
    params.set("hc", result.code);
    return params.toString();
}
/** Open Manpower Cal with a one-time handoff code (no session token in the URL). */
export async function openManpowerCalHandoff(session = loadFieldViewSession(), onError) {
    const base = MANPOWER_CAL_URL.replace(/#.*$/, "").replace(/\?.*$/, "");
    const active = session ?? loadFieldViewSession();
    if (!active?.profileId || !active.sessionToken?.trim()) {
        onError?.("Sign in to Field View first, then open Manpower.");
        window.open(base, "_blank", "noopener,noreferrer");
        return;
    }
    const hash = await createManpowerHandoffHash(active);
    if (!hash) {
        onError?.("Could not transfer your sign-in to Manpower. Enter your PIN or try again.");
        window.open(base, "_blank", "noopener,noreferrer");
        return;
    }
    window.open(`${base}#${hash}`, "_blank", "noopener,noreferrer");
}
/** @deprecated Use openManpowerCalHandoff — kept so older imports still compile. */
export function manpowerCalHandoffUrl(_session = loadFieldViewSession()) {
    return manpowerCalUrl();
}
