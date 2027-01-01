import { supabase } from "./supabase";
const BUCKET = "rfi-files";
const ACCEPTED_EXT = /\.(pdf|jpe?g|png)$/i;
export function isRfiAttachmentFile(file) {
    return ACCEPTED_EXT.test(file.name);
}
function safeFilename(name) {
    return name.replace(/[^\w.-]+/g, "_").slice(0, 80) || "file";
}
export function rfiAttachmentStoragePath(projectId, rfiId, fileId, filename) {
    return `${projectId}/${rfiId}/${fileId}_${safeFilename(filename)}`;
}
function storageErrorMessage(message, action) {
    if (/bucket not found/i.test(message)) {
        return `RFI file storage is not set up (${action}). Contact an admin if this persists.`;
    }
    return message;
}
export async function uploadRfiAttachment(projectId, rfiId, fileId, file) {
    const path = rfiAttachmentStoragePath(projectId, rfiId, fileId, file.name);
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
        upsert: true,
        contentType: file.type || undefined,
    });
    if (error)
        throw new Error(storageErrorMessage(error.message, "upload"));
    return { path, filename: file.name };
}
export async function downloadRfiAttachment(path) {
    const { data, error } = await supabase.storage.from(BUCKET).download(path);
    if (error || !data) {
        throw new Error(storageErrorMessage(error?.message ?? "Could not download attachment.", "download"));
    }
    return data.arrayBuffer();
}
export async function removeRfiAttachment(path) {
    if (!path)
        return;
    const { error } = await supabase.storage.from(BUCKET).remove([path]);
    if (error)
        throw new Error(storageErrorMessage(error.message, "remove"));
}
export async function removeRfiAttachments(paths) {
    const unique = [...new Set(paths.filter(Boolean))];
    if (!unique.length)
        return;
    const { error } = await supabase.storage.from(BUCKET).remove(unique);
    if (error)
        throw new Error(storageErrorMessage(error.message, "remove"));
}
