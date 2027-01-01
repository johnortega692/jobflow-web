import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useId, useState } from "react";
import { DateInput } from "../DateInput";
import { formatDateDisplay } from "../../lib/dateInputUtils";
import { applyWcDateOrdered, applyWcLineStage } from "../../lib/fieldTrackerStatus";
import { panelFabricationBlocked } from "../../lib/wcComponents";
import { FlagSwitch, StageStepper } from "./StageStepper";
import { trackingLink } from "../../lib/trackingLink";
import { WcComponentEditor } from "../wallcovering/WcComponentEditor";
/** Append "MM/DD/YYYY Delivered" on its own line. Skip if that stamp is already present. */
function appendDeliveredNote(notes, today = new Date()) {
    const stamp = `${formatDateDisplay(today)} Delivered`;
    const trimmed = notes.trim();
    if (!trimmed)
        return stamp;
    const already = trimmed.split(/\r?\n/).some((line) => line.trim() === stamp);
    if (already)
        return notes;
    return `${trimmed}\n${stamp}`;
}
/** Required lifecycle stages. Field measure and Shops are independent options. */
const STEPPER_STAGES = [
    { status: "Submittal Ordered", label: "Ordered", flag: "ordered" },
    { status: "Submitted for Approval", label: "Sent approval", flag: "sentForApproval" },
    { status: "Approved", label: "Approved", flag: "approved" },
    { status: "Material Ordered", label: "Material order", flag: "materialOrder" },
    { status: "Delivered", label: "Delivered", flag: "delivered" },
];
/** Inline (in-table) editor for a wallcovering tracker line. */
export function WcTrackerLineInlineEditor({ line, kind = "wallcovering", mode, saving, onChange, onSave, onCancel, onDelete, onPrintLabels, }) {
    const deliveryNotesId = useId();
    const [gateNote, setGateNote] = useState(null);
    const paint = kind === "paint";
    const shipment = trackingLink(line.tracking);
    function patch(p) {
        onChange({ ...line, ...p });
    }
    // Highest flagged stage = current; everything before it = done.
    const currentIdx = STEPPER_STAGES.reduce((acc, s, i) => (line[s.flag] ? i : acc), -1);
    return (_jsxs("div", { className: "stack wc-tracker-inline-editor", children: [_jsx("div", { className: "wc-stage-stepper-row", children: _jsx(StageStepper, { ariaLabel: "Pipeline stage", items: STEPPER_STAGES.map((stage, i) => ({
                        key: stage.status,
                        label: stage.label,
                        state: i < currentIdx ? "done" : i === currentIdx ? "current" : "todo",
                        title: `Set stage: ${stage.label}`,
                    })), onSelect: (key) => {
                        const stage = key;
                        if (!paint && (stage === "Material Ordered" || stage === "Delivered") && panelFabricationBlocked(line)) {
                            setGateNote("Fabric has to reach the fabricator before these panels can start fabrication.");
                            return;
                        }
                        setGateNote(null);
                        onChange(applyWcLineStage(line, stage));
                    } }) }), gateNote ? _jsx("p", { className: "banner banner-warn", children: gateNote }) : null, _jsxs("div", { className: "wc-tracker-editor-grid", children: [_jsxs("label", { children: [paint ? "Label" : "Label / WC label", _jsx("input", { value: line.label, onChange: (e) => patch({ label: e.target.value }) })] }), _jsxs("label", { className: "wc-col-3", children: [paint ? "Paint" : "Wallcovering name", _jsx("input", { value: line.wallcoveringName, onChange: (e) => patch({ wallcoveringName: e.target.value }) })] })] }), _jsxs("div", { className: "wc-tracker-editor-grid", children: [_jsxs("label", { children: ["Approval received", _jsx(DateInput, { todayButton: true, value: line.approvalReceived, onChange: (v) => patch({ approvalReceived: v }) })] }), _jsxs("label", { children: ["Date ordered", _jsx(DateInput, { todayButton: true, value: line.dateOrdered, onChange: (v) => onChange(applyWcDateOrdered(line, v)) })] }), _jsxs("label", { children: ["Ship date", _jsx(DateInput, { todayButton: true, value: line.shipDate, onChange: (v) => patch({ shipDate: v }) })] }), _jsxs("label", { children: ["Install date", _jsx(DateInput, { todayButton: true, value: line.installDate, onChange: (v) => patch({ installDate: v }) })] })] }), _jsxs("div", { className: "wc-tracker-editor-flags", children: [paint ? null : (_jsxs(_Fragment, { children: [_jsx(FlagSwitch, { label: "Field measure", tone: "ok", checked: line.fieldMeasurement, onChange: (v) => patch({ fieldMeasurement: v }) }), _jsx(FlagSwitch, { label: "Shops", tone: "ok", checked: line.shops, onChange: (v) => patch({ shops: v }) }), _jsx(FlagSwitch, { label: "Panels", tone: "accent", checked: line.panels, onChange: (v) => patch({ panels: v }) })] })), _jsx(FlagSwitch, { label: "Needs revision", tone: "warn", checked: line.revision, onChange: (v) => patch(v
                            ? {
                                revision: true,
                                approved: false,
                                fieldMeasurement: false,
                                shops: false,
                                materialOrder: false,
                                delivered: false,
                            }
                            : { revision: false }) })] }), _jsxs("details", { className: "wc-tracker-editor-more", open: line.revision ? true : undefined, children: [_jsx("summary", { children: "Follow-ups, notes & procurement" }), _jsxs("div", { className: "wc-tracker-editor-grid wc-tracker-editor-more-body", children: [_jsxs("label", { children: ["Lead time (weeks)", _jsx("input", { value: line.leadTime, onChange: (e) => patch({ leadTime: e.target.value }) })] }), _jsxs("label", { children: ["Package qty", _jsx("input", { value: line.packageQty, onChange: (e) => patch({ packageQty: e.target.value }) })] }), _jsxs("label", { children: ["Follow up", _jsx(DateInput, { todayButton: true, value: line.followUp, onChange: (v) => patch({ followUp: v }) })] }), _jsxs("label", { children: ["ESD follow up", _jsx(DateInput, { todayButton: true, value: line.esdFollowUp, onChange: (v) => patch({ esdFollowUp: v }) })] }), _jsxs("label", { children: ["Tracking", _jsx("input", { value: line.tracking, onChange: (e) => patch({ tracking: e.target.value }) }), shipment ? (_jsx("a", { className: "wc-tracking-link", href: shipment.url, target: "_blank", rel: "noopener noreferrer", children: "Track shipment" })) : null] }), _jsxs("label", { className: "wc-col-2", children: ["Link", _jsx("input", { value: line.dropbox, onChange: (e) => patch({ dropbox: e.target.value }) })] }), _jsxs("label", { children: ["Image URL", _jsx("input", { value: line.imageUrl, onChange: (e) => patch({ imageUrl: e.target.value }) })] }), _jsxs("div", { className: "wc-col-4", children: [_jsxs("div", { className: "wc-delivery-notes-head", children: [_jsx("label", { htmlFor: deliveryNotesId, children: "Delivery notes" }), _jsx("button", { type: "button", className: "wc-delivery-notes-stamp", title: "Add today's date and Delivered", onClick: () => patch({ notesDelivered: appendDeliveredNote(line.notesDelivered) }), children: "Delivered" })] }), _jsx("textarea", { id: deliveryNotesId, rows: 2, value: line.notesDelivered, onChange: (e) => patch({ notesDelivered: e.target.value }) })] }), line.revision && (_jsxs("label", { className: "wc-col-4", children: ["Revision notes", _jsx("textarea", { rows: 3, value: line.revisionNotes, placeholder: paint ? "Required while this paint needs revision" : "Required while this wallcovering needs revision", onChange: (e) => patch({ revisionNotes: e.target.value }) })] }))] })] }), paint ? null : (_jsx(WcComponentEditor, { parentLabel: line.label, components: line.components ?? [], mode: "tracker", panels: line.panels, fabricatedAssembly: line.fabricatedAssembly, shopDrawings: line.shopDrawings, e84ClassA: line.e84ClassA, onChange: (components) => patch({ components }), onPanelFlags: (flags) => patch(flags) })), _jsxs("div", { className: "row-between wrap wc-tracker-inline-editor-footer", children: [_jsx("div", { className: "row-gap wrap", children: mode === "edit" && onDelete && (_jsx("button", { type: "button", className: "btn btn-ghost btn-sm wc-tracker-delete-btn", disabled: saving, onClick: onDelete, children: "Delete line" })) }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: saving, onClick: onCancel, children: "Cancel" }), onPrintLabels ? (_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: saving, onClick: onPrintLabels, children: "Package labels" })) : null, _jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: saving, onClick: onSave, children: saving ? "Saving…" : "Save line" })] })] })] }));
}
