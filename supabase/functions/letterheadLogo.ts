import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const LETTERHEAD_MARKERS = [
  "/storage/v1/object/public/letterhead/",
  "/storage/v1/object/sign/letterhead/",
  "/storage/v1/object/authenticated/letterhead/",
  "/storage/v1/render/image/public/letterhead/",
  "/storage/v1/render/image/sign/letterhead/",
  "/storage/v1/render/image/authenticated/letterhead/",
];

export function letterheadObjectPath(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  for (const marker of LETTERHEAD_MARKERS) {
    const at = url.indexOf(marker);
    if (at < 0) continue;
    const rest = url.slice(at + marker.length).split("?")[0] ?? "";
    if (!rest) return null;
    try {
      return decodeURIComponent(rest);
    } catch {
      return rest;
    }
  }
  return null;
}

export async function downloadLetterheadLogo(
  supabase: SupabaseClient,
  raw: string,
): Promise<{ bytes: Uint8Array; type: string } | null> {
  const url = raw.trim();
  if (!url) return null;
  const path = letterheadObjectPath(url);
  if (path) {
    const { data, error } = await supabase.storage.from("letterhead").download(path);
    if (!error && data && data.size) {
      return {
        bytes: new Uint8Array(await data.arrayBuffer()),
        type: data.type || "image/png",
      };
    }
  }
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length) return null;
    return { bytes, type: (res.headers.get("content-type") ?? "image/png").split(";")[0]?.trim() || "image/png" };
  } catch {
    return null;
  }
}
