import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import type { PDFDocument, PDFImage } from "https://esm.sh/pdf-lib@1.17.1";
import { resolveDisplayCompanyName } from "../displayCompanyName.ts";

export type OrderBranding = {
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  logoUrl: string;
};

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

/** Order PDFs draw the logo at about 150px. A full letterhead file can be thousands of pixels wide and crash the submit worker. */
function orderLogoUrl(url: string): string {
  const marker = "/storage/v1/object/public/";
  const at = url.indexOf(marker);
  if (at < 0) return url;
  const rendered = `${url.slice(0, at)}/storage/v1/render/image/public/${url.slice(at + marker.length)}`;
  return `${rendered}${rendered.includes("?") ? "&" : "?"}width=400`;
}

function imagePixelSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    if (width > 0 && height > 0) return { width, height };
    return null;
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = bytes[i + 1]!;
      if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        i += 2;
        continue;
      }
      const len = (bytes[i + 2]! << 8) | bytes[i + 3]!;
      if (len < 2) return null;
      const sof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
      if (sof) {
        const height = (bytes[i + 5]! << 8) | bytes[i + 6]!;
        const width = (bytes[i + 7]! << 8) | bytes[i + 8]!;
        if (width > 0 && height > 0) return { width, height };
        return null;
      }
      i += 2 + len;
    }
  }
  return null;
}

function pngPixelCount(bytes: Uint8Array): number | null {
  const size = imagePixelSize(bytes);
  if (!size || bytes[0] !== 0x89) return null;
  return size.width * size.height;
}

const EMAIL_LOGO_MAX_W = 200;
const EMAIL_LOGO_MAX_H = 52;

function emailLogoDisplaySize(bytes: Uint8Array): { width: number; height: number } | null {
  const size = imagePixelSize(bytes);
  if (!size) return null;
  const scale = Math.min(EMAIL_LOGO_MAX_H / size.height, EMAIL_LOGO_MAX_W / size.width, 1);
  return {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
  };
}

/** Outlook and some mail apps ignore CSS max-width and draw the image at its pixel size. */
function sizeEmailLogo(html: string, src: string, size: { width: number; height: number } | null): string {
  if (!size) return html;
  const needle = `src="${src}"`;
  const at = html.indexOf(needle);
  if (at < 0) return html;
  const start = html.lastIndexOf("<img", at);
  const end = html.indexOf(">", at);
  if (start < 0 || end < 0) return html;
  let tag = html.slice(start, end + 1);
  tag = tag.replace(/\s(?:width|height)="[^"]*"/g, "");
  tag = tag.replace("<img", `<img width="${size.width}" height="${size.height}"`);
  const style = `width:${size.width}px;height:${size.height}px;max-width:${EMAIL_LOGO_MAX_W}px;max-height:${EMAIL_LOGO_MAX_H}px;display:block;border:0;`;
  if (/\sstyle="[^"]*"/.test(tag)) tag = tag.replace(/\sstyle="[^"]*"/, ` style="${style}"`);
  else tag = tag.replace("<img", `<img style="${style}"`);
  return html.slice(0, start) + tag + html.slice(end + 1);
}

export async function embedLogoImage(doc: PDFDocument, logoUrl: string): Promise<PDFImage | null> {
  const url = logoUrl.trim();
  if (!url || !/^https?:\/\//i.test(url)) return null;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const pixels = pngPixelCount(bytes);
    if (pixels != null && pixels > 2_000_000) return null;
    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    if (type.includes("png") || url.toLowerCase().includes(".png")) return doc.embedPng(bytes);
    if (type.includes("jpeg") || type.includes("jpg") || /\.jpe?g/i.test(url)) return doc.embedJpg(bytes);
    return doc.embedPng(bytes);
  } catch {
    return null;
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Inline logo as a data URI so inbox previews do not show the raw Supabase URL. */
export async function embedLogoUrlInHtml(html: string, logoUrl: string): Promise<string> {
  const url = logoUrl.trim();
  if (!url || !html.trim() || url.startsWith("data:")) return html;

  try {
    const res = await fetch(url);
    if (!res.ok) return html;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length || bytes.length > 400_000) return html;
    const pixels = pngPixelCount(bytes);
    if (pixels != null && pixels > 2_000_000) return html;
    const type = (res.headers.get("content-type") ?? "image/png").split(";")[0]?.trim() || "image/png";
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
    const dataUrl = `data:${type};base64,${btoa(binary)}`;
    let out = html.split(url).join(dataUrl);
    out = out.replace(new RegExp(escapeRegExp(url), "g"), dataUrl);
    return sizeEmailLogo(out, dataUrl, emailLogoDisplaySize(bytes));
  } catch {
    return html;
  }
}
