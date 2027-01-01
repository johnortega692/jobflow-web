import { normalizeWcComponents } from "../lib/wcComponents.js";
export function trackerLineTrade(line) {
    return line.trade === "paint" ? "paint" : "wallcovering";
}
export const defaultWcTrackerState = () => ({
    submittalOrdered: false,
    submittedForApproval: false,
    revision: false,
    revisionNotes: "",
    approved: false,
    creativeTeam: "",
    followUp: "",
});
export const defaultWcTrackerLineFields = () => ({
    panels: false,
    ordered: false,
    sentForApproval: false,
    revision: false,
    revisionNotes: "",
    approved: false,
    fieldMeasurement: false,
    shops: false,
    materialOrder: false,
    delivered: false,
    installDate: "",
    followUp: "",
    esdFollowUp: "",
    packageQty: "",
    manufacturer: "",
    product: "",
    color: "",
    orderQty: "",
    orderUnit: "",
    orderNotes: "",
    leadTime: "",
    approvalReceived: "",
    dateOrdered: "",
    shipDate: "",
    tracking: "",
    notesDelivered: "",
    dropbox: "",
    imageUrl: "",
    shareToken: "",
    components: [],
    fabricatedAssembly: false,
    shopDrawings: false,
    e84ClassA: false,
});
export const defaultPaintTrackerState = () => ({
    matchExisting: false,
    submittalOrdered: false,
    submittedForApproval: false,
    revision: false,
    revisionNotes: "",
        approved: false,
        orderNote: "",
        nightsWeekends: false,
    noPaint: false,
    fsi: false,
    paintVendor: "PPG",
    creativeTeam: "",
    followUp: "",
});
export function normalizePaintTrackerState(raw) {
    const base = defaultPaintTrackerState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return base;
    const o = raw;
    return {
        ...base,
        matchExisting: Boolean(o.matchExisting),
        submittalOrdered: Boolean(o.submittalOrdered),
        submittedForApproval: Boolean(o.submittedForApproval),
        revision: Boolean(o.revision),
        revisionNotes: String(o.revisionNotes ?? ""),
        approved: Boolean(o.approved),
        orderNote: String(o.orderNote ?? ""),
        nightsWeekends: Boolean(o.nightsWeekends),
        noPaint: Boolean(o.noPaint),
        fsi: Boolean(o.fsi),
        paintVendor: String(o.paintVendor ?? base.paintVendor) || "PPG",
        creativeTeam: String(o.creativeTeam ?? ""),
        followUp: Boolean(o.approved) ? "" : String(o.followUp ?? ""),
    };
}
export function normalizeWcTrackerLine(raw, fallbackId) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return null;
    const o = raw;
    const label = String(o.label ?? "").trim();
    const wallcoveringName = String(o.wallcoveringName ?? "").trim();
    if (!label && !wallcoveringName)
        return null;
    const defaults = defaultWcTrackerLineFields();
    return {
        id: String(o.id ?? fallbackId),
        trade: o.trade === "paint" ? "paint" : "wallcovering",
        label,
        wallcoveringName,
        panels: Boolean(o.panels),
        ordered: Boolean(o.ordered),
        sentForApproval: Boolean(o.sentForApproval),
        revision: Boolean(o.revision),
        revisionNotes: String(o.revisionNotes ?? defaults.revisionNotes),
        approved: Boolean(o.approved),
        fieldMeasurement: Boolean(o.fieldMeasurement),
        shops: Boolean(o.shops),
        materialOrder: Boolean(o.materialOrder),
        delivered: Boolean(o.delivered),
        installDate: String(o.installDate ?? defaults.installDate),
        followUp: String(o.followUp ?? defaults.followUp),
        esdFollowUp: String(o.esdFollowUp ?? defaults.esdFollowUp),
        packageQty: String(o.packageQty ?? defaults.packageQty),
        manufacturer: String(o.manufacturer ?? defaults.manufacturer),
        product: String(o.product ?? defaults.product),
        color: String(o.color ?? defaults.color),
        orderQty: String(o.orderQty ?? defaults.orderQty),
        orderUnit: String(o.orderUnit ?? defaults.orderUnit),
        orderNotes: String(o.orderNotes ?? defaults.orderNotes),
        orderSelected: typeof o.orderSelected === "boolean" ? o.orderSelected : undefined,
        leadTime: String(o.leadTime ?? defaults.leadTime),
        approvalReceived: String(o.approvalReceived ?? defaults.approvalReceived),
        dateOrdered: String(o.dateOrdered ?? defaults.dateOrdered),
        shipDate: String(o.shipDate ?? defaults.shipDate),
        tracking: String(o.tracking ?? defaults.tracking),
        notesDelivered: String(o.notesDelivered ?? defaults.notesDelivered),
        dropbox: String(o.dropbox ?? defaults.dropbox),
        imageUrl: String(o.imageUrl ?? defaults.imageUrl),
        shareToken: String(o.shareToken ?? defaults.shareToken).trim(),
        components: normalizeWcComponents(o.components, label),
        fabricatedAssembly: Boolean(o.fabricatedAssembly),
        shopDrawings: Boolean(o.shopDrawings),
        e84ClassA: Boolean(o.e84ClassA),
    };
}
export function normalizeWcTrackerState(raw) {
    const base = defaultWcTrackerState();
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return base;
    const o = raw;
    return {
        ...base,
        submittalOrdered: Boolean(o.submittalOrdered),
        submittedForApproval: Boolean(o.submittedForApproval),
        revision: Boolean(o.revision),
        revisionNotes: String(o.revisionNotes ?? ""),
        approved: Boolean(o.approved),
        creativeTeam: String(o.creativeTeam ?? ""),
        followUp: String(o.followUp ?? ""),
    };
}
export function normalizeWcTrackerLines(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw
        .map((line, i) => normalizeWcTrackerLine(line, `line-${i}`))
        .filter((l) => l !== null);
}
export function createEmptyWcTrackerLine(trade = "wallcovering") {
    return {
        id: `line-${Date.now()}`,
        trade,
        label: "",
        wallcoveringName: "",
        ...defaultWcTrackerLineFields(),
        ...(trade === "paint" ? { orderUnit: "GAL" } : {}),
    };
}
