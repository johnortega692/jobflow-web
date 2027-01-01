import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useState } from "react";
import { formatSubmittalHistoryLabel, isLockedPackageStatus, latestHistoryEntryPerPackage, normalizeHistoryEntry, } from "../../lib/submittalHistory";
export function TransmittalSheetPickerModal({ scope, history, selected, onSave, onClose }) {
    const [picked, setPicked] = useState(new Set(selected));
    const label = scope === "paint" ? "Paint" : scope === "wallcovering" ? "Wallcovering" : "FRP";
    const packages = latestHistoryEntryPerPackage(history);
    function toggle(n) {
        setPicked((prev) => {
            const next = new Set(prev);
            if (next.has(n))
                next.delete(n);
            else
                next.add(n);
            return next;
        });
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack", onClick: (e) => e.stopPropagation(), children: [_jsxs("h3", { children: ["Choose ", label, " submittal sheet(s)"] }), _jsxs("p", { className: "muted small", children: ["Select which ", label.toLowerCase(), " submittal numbers to append when combining the PDF. Issued revisions are preferred; the live tab draft is used if nothing is issued yet."] }), !packages.length ? (_jsxs("p", { className: "muted", children: ["No saved ", label.toLowerCase(), " submittals yet \u2014 save the ", label, " tab first."] })) : (_jsx("ul", { className: "transmittal-sheet-pick-list", children: packages.map((h) => {
                        const normalized = normalizeHistoryEntry(h);
                        const issued = isLockedPackageStatus(normalized.issue_status);
                        return (_jsx("li", { children: _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: picked.has(h.submittal_number), onChange: () => toggle(h.submittal_number) }), formatSubmittalHistoryLabel(h), !issued ? (_jsx("span", { className: "transmittal-sheet-pick-draft muted small", children: " \u00B7 draft" })) : null] }) }, `${h.submittal_number}-${h.revision_number ?? 0}`));
                    }) })), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: () => onSave([...picked].sort((a, b) => a - b)), children: "Save selection" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
