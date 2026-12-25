import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { downloadLetterheadLogo } from "../letterheadLogo.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "POST required" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);
    const body = (await req.json()) as {
      caller_id?: string | null;
      session_token?: string;
      token?: string;
    };
    const callerId = body.caller_id?.trim() || null;
    const sessionToken = body.session_token?.trim() ?? "";
    const token = body.token?.trim() ?? "";

    const { data, error } = await supabase.rpc("field_tools_extra_work_letterhead", {
      p_caller_id: callerId,
      p_session_token: sessionToken,
      p_token: token,
    });
    if (error || !data || typeof data !== "object") {
      return jsonResponse({ error: "Not authorized" }, 401);
    }
    const payload = data as Record<string, unknown>;
    const logoUrl = String(payload.logo_url ?? "").trim();
    if (!logoUrl && !String(payload.company_name ?? "").trim()) {
      return jsonResponse({ error: "Not authorized" }, 401);
    }
    if (!logoUrl) return jsonResponse({ error: "No logo" }, 404);

    const loaded = await downloadLetterheadLogo(supabase, logoUrl);
    if (!loaded) return jsonResponse({ error: "Could not load logo" }, 404);

    return new Response(loaded.bytes, {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": loaded.type || "image/png",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return jsonResponse({ error: "Could not load logo" }, 500);
  }
});
