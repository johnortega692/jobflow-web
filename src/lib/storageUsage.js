import { supabase } from "./supabase.js";
const BUCKET_LABELS = {
    "sds-files": "SDS files",
    "field-tools-receipts": "Field receipts",
    "work-orders": "Work orders",
    "extra-work-tag-pdfs": "Extra work tags",
    letterhead: "Letterhead",
    "rental-calloff-photos": "Rental photos",
    "job-files": "Job files",
    "safety-record-pdfs": "Safety records",
    "rfi-files": "RFI files",
};
export function storageBucketLabel(bucket) {
    return BUCKET_LABELS[bucket] ?? bucket.replace(/-/g, " ");
}
export function formatStorageBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0)
        return "0 B";
    if (bytes < 1024)
        return `${Math.round(bytes)} B`;
    const units = ["KB", "MB", "GB", "TB"];
    let value = bytes / 1024;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit += 1;
    }
    const digits = value >= 10 || unit === 0 ? 0 : 1;
    return `${value.toFixed(digits)} ${units[unit]}`;
}
export function storageFileName(path) {
    const name = path.split("/").filter(Boolean).pop() ?? path;
    try {
        return decodeURIComponent(name);
    }
    catch {
        return name;
    }
}
/** Included uploaded-file storage on the Supabase Free plan. */
export const FILE_STORAGE_QUOTA_BYTES = 1024 * 1024 * 1024;
function asNumber(value) {
    const number = typeof value === "number" ? value : Number(value);
    return Number.isFinite(number) ? number : 0;
}
function asBuckets(value) {
    if (!Array.isArray(value))
        return [];
    return value
        .map((row) => {
        if (!row || typeof row !== "object")
            return null;
        const item = row;
        const bucket = typeof item.bucket === "string" ? item.bucket : "";
        if (!bucket)
            return null;
        return { bucket, files: asNumber(item.files), bytes: asNumber(item.bytes) };
    })
        .filter((row) => row !== null);
}
function asLargest(value) {
    if (!Array.isArray(value))
        return [];
    return value
        .map((row) => {
        if (!row || typeof row !== "object")
            return null;
        const item = row;
        const bucket = typeof item.bucket === "string" ? item.bucket : "";
        const path = typeof item.path === "string" ? item.path : "";
        if (!bucket || !path)
            return null;
        return {
            bucket,
            path,
            bytes: asNumber(item.bytes),
            createdAt: typeof item.created_at === "string" ? item.created_at : null,
        };
    })
        .filter((row) => row !== null);
}
export async function loadStorageUsage() {
    const { data, error } = await supabase.rpc("storage_usage");
    if (error)
        throw new Error(error.message);
    const payload = (data ?? {});
    const buckets = asBuckets(payload.buckets);
    return {
        buckets,
        largest: asLargest(payload.largest),
        totalBytes: buckets.reduce((sum, row) => sum + row.bytes, 0),
        totalFiles: buckets.reduce((sum, row) => sum + row.files, 0),
    };
}
