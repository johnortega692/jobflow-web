import { emptyWallcoveringItem } from "../types/tradeDocuments";
import { applyGotTrackComponents, hasGotTrack, isApsTrackItem } from "./wcComponents";
export const WC_TRACK_MFR = "APS";
export const WC_TRACK_PRODUCT = "Track and Infill";
export function isTrackInfillItem(item) {
    return isApsTrackItem(item);
}
export function trackInfillPreset(previous) {
    if (previous && isTrackInfillItem(previous)) {
        return {
            ...previous,
            label: "",
            include_in_submittal: false,
            unit: previous.unit?.trim() || "LF",
        };
    }
    return {
        ...emptyWallcoveringItem(),
        manufacturer: WC_TRACK_MFR,
        product: WC_TRACK_PRODUCT,
        unit: "LF",
        include_in_submittal: false,
    };
}
/** Keep track row pinned last when present. */
export function withTrackRowLast(items) {
    const track = items.find(isTrackInfillItem);
    const rest = items.filter((i) => !isTrackInfillItem(i));
    return track ? [...rest, track] : rest;
}
export function applyGotTrackToggle(items, gotTrack, _previousTrack) {
    const next = applyGotTrackComponents(items, gotTrack);
    return next.length ? next : [emptyWallcoveringItem()];
}
export function detectGotTrack(items) {
    return hasGotTrack(items);
}
