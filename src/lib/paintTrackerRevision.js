/** @deprecated Notes no longer auto-toggle revision; kept for callers that read stored state as-is. */
export function harmonizeTrackerRevision(state) {
    return state;
}
/** @deprecated Use harmonizeTrackerRevision */
export function harmonizePaintTrackerRevision(state) {
    return harmonizeTrackerRevision(state);
}
export function validateTrackerRevisionSave(next, _lastSaved) {
    if (!next.revision)
        return null;
    const notes = next.revisionNotes.trim();
    if (!notes) {
        return "Enter revision notes — they appear on Field View when status is Needs Revision.";
    }
    return null;
}
/** @deprecated Use validateTrackerRevisionSave */
export function validatePaintTrackerRevisionSave(next, lastSaved) {
    return validateTrackerRevisionSave(next, lastSaved);
}
export function applyTrackerRevisionPatch(current, patch, lastSaved) {
    let next = { ...current, ...patch };
    if ("revision" in patch && patch.revision === false) {
        // Keep notes text; revision off is enough to clear Needs Revision status.
    }
    if ("revision" in patch && patch.revision === true && !next.revisionNotes.trim()) {
        return {
            next: { ...next, revision: true },
            validationError: "Enter revision notes — they appear on Field View when status is Needs Revision.",
            scheduleSave: false,
        };
    }
    const validationError = validateTrackerRevisionSave(next, lastSaved);
    return {
        next,
        validationError,
        scheduleSave: !validationError,
    };
}
/** @deprecated Use applyTrackerRevisionPatch */
export function applyPaintTrackerRevisionPatch(current, patch, lastSaved) {
    return applyTrackerRevisionPatch(current, patch, lastSaved);
}
