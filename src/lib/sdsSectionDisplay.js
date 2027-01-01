import { SDS_ATTACHMENT_KINDS, attachmentSummary, notesFromAttachments, sectionHasAttachment, } from "./sdsSectionModel";
export function sdsNotesPreview(text, maxLen = 42) {
    const t = text.trim();
    if (t.length <= maxLen)
        return t;
    return `${t.slice(0, maxLen - 1)}…`;
}
export function sdsSectionNotes(section) {
    return notesFromAttachments(section);
}
export function sdsFileMark(hasFile) {
    return hasFile ? "✓" : "✗";
}
export function sdsAttachmentSummary(section) {
    return attachmentSummary(section);
}
export function sdsHasAttachment(section, kind) {
    return sectionHasAttachment(section, kind);
}
export { SDS_ATTACHMENT_KINDS };
