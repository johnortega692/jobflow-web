import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import type { PDFDocument, PDFImage } from "https://esm.sh/pdf-lib@1.17.1";
import { decode, encode } from "https://esm.sh/fast-png@6.2.0";
import { resolveDisplayCompanyName } from "../displayCompanyName.ts";
import { downloadLetterheadLogo } from "../letterheadLogo.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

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

function letterheadAdmin() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
}

/** Keep the stored letterhead URL. Private buckets cannot use the public image renderer. */
function orderLogoUrl(url: string): string {
  return url;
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

const EMAIL_LOGO_MAX_W = 200;
const EMAIL_LOGO_MAX_H = 52;
const EMAIL_LOGO_MAX_BYTES = 400_000;
const MAX_LOGO_PIXELS = 2_000_000;
const PREPARED_LOGO_MAX_W = 800;
const PREPARED_LOGO_MAX_H = 400;

type PreparedLogo = { bytes: Uint8Array; type: string };

function logoNeedsShrink(bytes: Uint8Array): boolean {
  if (bytes.length > EMAIL_LOGO_MAX_BYTES) return true;
  const size = imagePixelSize(bytes);
  return size != null && size.width * size.height > MAX_LOGO_PIXELS;
}

function boxResize(
  src: Uint8Array,
  sw: number,
  sh: number,
  channels: number,
  dw: number,
  dh: number,
): Uint8Array {
  const out = new Uint8Array(dw * dh * channels);
  for (let y = 0; y < dh; y++) {
    const y0 = Math.floor((y * sh) / dh);
    const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * sh) / dh));
    for (let x = 0; x < dw; x++) {
      const x0 = Math.floor((x * sw) / dw);
      const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * sw) / dw));
      const count = (x1 - x0) * (y1 - y0);
      const sums = new Array<number>(channels).fill(0);
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) {
          const si = (sy * sw + sx) * channels;
          for (let c = 0; c < channels; c++) sums[c]! += src[si + c]!;
        }
      }
      const di = (y * dw + x) * channels;
      for (let c = 0; c < channels; c++) out[di + c] = Math.round(sums[c]! / count);
    }
  }
  return out;
}

function shrinkOversizedPng(bytes: Uint8Array): PreparedLogo | null {
  try {
    const decoded = decode(bytes);
    const channels = decoded.channels;
    const depth = decoded.depth ?? 8;
    if (depth !== 8 || (channels !== 1 && channels !== 3 && channels !== 4)) return null;
    const scale = Math.min(PREPARED_LOGO_MAX_W / decoded.width, PREPARED_LOGO_MAX_H / decoded.height, 1);
    const dw = Math.max(1, Math.round(decoded.width * scale));
    const dh = Math.max(1, Math.round(decoded.height * scale));
    const data = decoded.data instanceof Uint8Array ? decoded.data : new Uint8Array(decoded.data);
    const resized = scale < 1 ? boxResize(data, decoded.width, decoded.height, channels, dw, dh) : data;
    const encoded = encode({ width: dw, height: dh, data: resized, channels, depth: 8 });
    if (!encoded.length || encoded.length > EMAIL_LOGO_MAX_BYTES) return null;
    const pixels = dw * dh;
    if (pixels > MAX_LOGO_PIXELS) return null;
    return { bytes: encoded, type: "image/png" };
  } catch {
    return null;
  }
}

function logoForOutput(loaded: { bytes: Uint8Array; type: string }): PreparedLogo | null {
  if (!loaded.bytes.length) return null;
  if (!logoNeedsShrink(loaded.bytes)) return { bytes: loaded.bytes, type: loaded.type || "image/png" };
  return shrinkOversizedPng(loaded.bytes);
}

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
    const loaded = await downloadLetterheadLogo(letterheadAdmin(), url);
    if (!loaded) return null;
    const prepared = logoForOutput(loaded);
    if (!prepared) return null;
    const bytes = prepared.bytes;
    const type = prepared.type.toLowerCase();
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
    const loaded = await downloadLetterheadLogo(letterheadAdmin(), url);
    if (!loaded) return html;
    const prepared = logoForOutput(loaded);
    if (!prepared) return html;
    const bytes = prepared.bytes;
    const type = prepared.type.split(";")[0]?.trim() || "image/png";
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
