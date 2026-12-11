import { supabase } from "./supabase";
import type { MeetingEditedFile } from "./paintMeeting";

const BUCKET = "meeting-files";
const MAX_BYTES = 20 * 1024 * 1024;

export function isMeetingEditedFile(file: File): boolean {
  return /\.(pdf|docx)$/i.test(file.name);
}

function safeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "file";
  return base.replace(/[^\w.-]+/g, "_").slice(0, 80) || "file";
}

function contentType(name: string): string {
  return name.toLowerCase().endsWith(".pdf")
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
}

function storageError(message: string): string {
  if (/bucket not found/i.test(message)) {
    return "Meeting file storage is not set up. Contact an admin if this persists.";
  }
  return message;
}

export function meetingFileBelongs(meetingId: string, path: string): boolean {
  return path.startsWith(`${meetingId}/`) && !path.includes("..");
}

export async function uploadMeetingEditedFile(meetingId: string, file: File): Promise<MeetingEditedFile> {
  if (!isMeetingEditedFile(file)) throw new Error("Upload a Word (.docx) or PDF file.");
  if (file.size > MAX_BYTES) throw new Error("That file is larger than 20 MB.");
  const path = `${meetingId}/${crypto.randomUUID()}_${safeFilename(file.name)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    upsert: false,
    contentType: file.type || contentType(file.name),
  });
  if (error) throw new Error(storageError(error.message));
  return { path, name: file.name, uploadedAt: new Date().toISOString() };
}

export async function downloadMeetingEditedFile(file: MeetingEditedFile): Promise<void> {
  const { data, error } = await supabase.storage.from(BUCKET).download(file.path);
  if (error || !data) throw new Error(storageError(error?.message ?? "Could not download the file."));
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}

export async function removeMeetingEditedFile(path: string): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw new Error(storageError(error.message));
}
