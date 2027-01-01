const LETTERHEAD_MARKERS = [
    "/storage/v1/object/public/letterhead/",
    "/storage/v1/object/sign/letterhead/",
    "/storage/v1/object/authenticated/letterhead/",
    "/storage/v1/render/image/public/letterhead/",
    "/storage/v1/render/image/sign/letterhead/",
    "/storage/v1/render/image/authenticated/letterhead/",
];
/** Object path inside the letterhead bucket, or null when the URL is not a letterhead file. */
export function letterheadObjectPath(raw) {
    const url = raw.trim();
    if (!url)
        return null;
    for (const marker of LETTERHEAD_MARKERS) {
        const at = url.indexOf(marker);
        if (at < 0)
            continue;
        const rest = url.slice(at + marker.length).split("?")[0] ?? "";
        if (!rest)
            return null;
        try {
            return decodeURIComponent(rest);
        }
        catch {
            return rest;
        }
    }
    return null;
}
/** Keep a stable stored URL. Signed URLs expire and must not be saved. */
export function stableLetterheadUrl(raw) {
    const trimmed = raw.trim();
    const path = letterheadObjectPath(trimmed);
    if (!path)
        return trimmed;
    const origin = trimmed.split("/storage/v1/")[0] ?? "";
    if (!origin)
        return trimmed;
    return `${origin}/storage/v1/object/public/letterhead/${path}`;
}
async function storageClient() {
    if (typeof window === "undefined") {
        const admin = await import("./supabaseAdmin.js");
        if (admin.isSupabaseAdminConfigured())
            return admin.getSupabaseAdmin();
    }
    const { supabase } = await import("./supabase.js");
    return supabase;
}
/** Signed URL for on-screen previews. Falls back to the original URL. */
export async function resolveLetterheadDisplayUrl(raw) {
    const trimmed = raw.trim();
    const path = letterheadObjectPath(trimmed);
    if (!path)
        return trimmed;
    try {
        const client = await storageClient();
        const { data, error } = await client.storage.from("letterhead").createSignedUrl(path, 60 * 60 * 8);
        if (error || !data?.signedUrl)
            return trimmed;
        return data.signedUrl;
    }
    catch {
        return trimmed;
    }
}
async function bytesFromBlob(blob) {
    if (!blob.size)
        return null;
    return {
        bytes: new Uint8Array(await blob.arrayBuffer()),
        type: blob.type || "image/png",
    };
}
/** Download a letterhead logo from private storage, or fetch any other image URL. */
export async function fetchLetterheadLogoBytes(raw) {
    let url = raw.trim();
    if (!url)
        return null;
    if (url.startsWith("/") && typeof window !== "undefined") {
        url = `${window.location.origin}${url}`;
    }
    const path = letterheadObjectPath(url);
    if (path) {
        try {
            const client = await storageClient();
            const { data, error } = await client.storage.from("letterhead").download(path);
            if (!error && data) {
                const loaded = await bytesFromBlob(data);
                if (loaded)
                    return loaded;
            }
        }
        catch {
            /* Fall through to a normal fetch for public or signed URLs. */
        }
    }
    try {
        const res = await fetch(url);
        if (!res.ok)
            return null;
        return bytesFromBlob(await res.blob());
    }
    catch {
        return null;
    }
}
export async function fetchLetterheadLogoBlob(raw) {
    const loaded = await fetchLetterheadLogoBytes(raw);
    if (!loaded)
        return null;
    const copy = new Uint8Array(loaded.bytes.byteLength);
    copy.set(loaded.bytes);
    return new Blob([copy], { type: loaded.type || "image/png" });
}
