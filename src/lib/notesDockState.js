export const NOTES_DOCK_MIN_WIDTH = 46;
export const NOTES_DOCK_STD_WIDTH = 340;
export const NOTES_DOCK_WIDE_WIDTH = 600;
export const NOTES_DOCK_RESIZE_MIN = 300;
export const NOTES_DOCK_RESIZE_MAX = 760;
/** Widths at or above this count as "wide". */
export const NOTES_DOCK_WIDE_AT = 520;
const STORAGE_KEY = "jobflow.projects.notesDock.v1";
export function widthForMode(mode) {
    return mode === "wide" ? NOTES_DOCK_WIDE_WIDTH : NOTES_DOCK_STD_WIDTH;
}
export function modeForWidth(width) {
    return width >= NOTES_DOCK_WIDE_AT ? "wide" : "std";
}
export function clampDockWidth(width) {
    return Math.min(NOTES_DOCK_RESIZE_MAX, Math.max(NOTES_DOCK_RESIZE_MIN, Math.round(width)));
}
const DEFAULT_STATE = { mode: "std", last: "std", width: NOTES_DOCK_STD_WIDTH };
export function loadNotesDockState() {
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw)
            return DEFAULT_STATE;
        const parsed = JSON.parse(raw);
        const last = parsed.last === "wide" ? "wide" : "std";
        const mode = parsed.mode === "min" || parsed.mode === "wide" || parsed.mode === "std" ? parsed.mode : "std";
        const width = typeof parsed.width === "number" && Number.isFinite(parsed.width) ? clampDockWidth(parsed.width) : widthForMode(last);
        return { mode, last, width };
    }
    catch {
        return DEFAULT_STATE;
    }
}
export function saveNotesDockState(state) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
    catch {
        // Private mode or full storage: the panel still works for this visit.
    }
}
