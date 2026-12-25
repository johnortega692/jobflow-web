import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import type { PDFDocument, PDFImage } from "https://esm.sh/pdf-lib@1.17.1";
import { resolveDisplayCompanyName } from "../displayCompanyName.ts";
import { downloadLetterheadLogo } from "../letterheadLogo.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

export type OrderBranding = {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  logoUrl: string;
};

function letterheadAdmin() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

function orderLogoUrl(url: string): string {
  return url;
}

export async function loadOrderBranding(
  supabase: SupabaseClient,
  fallbackCompanyName: string,
): Promise<OrderBranding> {
  const envLogo = Deno.env.get("COMPANY_LOGO_URL")?.trim() ?? "";
  const { data } = await supabase.from("org_settings").select("settings").eq("id", 1).maybeSingle();
  const settings = (data?.settings ?? {}) as Record<string, unknown>;

  const rawName = String(settings.company_name ?? fallbackCompanyName).trim() || fallbackCompanyName;

  return {
    companyName: resolveDisplayCompanyName(rawName),
    companyAddress: String(settings.company_address ?? "").trim(),
    companyPhone: String(settings.company_phone ?? "").trim(),
    logoUrl: orderLogoUrl(
      String(settings.field_tools_logo_url ?? "").trim() || String(settings.logo_url ?? envLogo).trim(),
    ),
  };
}

export async function embedLogoImage(doc: PDFDocument, logoUrl: string): Promise<PDFImage | null> {
  const url = logoUrl.trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;

  try {
    const loaded = await downloadLetterheadLogo(letterheadAdmin(), url);
    if (!loaded) return null;
    const bytes = loaded.bytes;
    const type = loaded.type.toLowerCase();
    if (type.includes("png") || url.toLowerCase().includes(".png")) return doc.embedPng(bytes);
    if (type.includes("jpeg") || type.includes("jpg") || /\.jpe?g/i.test(url)) return doc.embedJpg(bytes);
    return doc.embedPng(bytes);
  } catch {
    return null;
  }
}
