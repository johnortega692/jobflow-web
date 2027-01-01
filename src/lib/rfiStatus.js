export const RFI_STATUS_OPEN = "Open";
export const RFI_STATUS_CLOSED = "Closed";
export function normalizeRfiStatus(raw) {
    if ((raw ?? "").trim().toLowerCase() === "closed")
        return RFI_STATUS_CLOSED;
    return RFI_STATUS_OPEN;
}
export function isRfiClosed(raw) {
    return normalizeRfiStatus(raw) === RFI_STATUS_CLOSED;
}
export function rfiStatusCounts(rfis) {
    const total = rfis.length;
    const closed = rfis.filter((r) => isRfiClosed(r.status)).length;
    return { total, open: total - closed, closed };
}
