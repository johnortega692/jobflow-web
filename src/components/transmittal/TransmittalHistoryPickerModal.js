import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { formatSubmittalHistoryLabel } from "../../lib/submittalHistory";
export function TransmittalHistoryPickerModal({ paintHistory, wcHistory, onAddPaint, onAddWallcovering, onClose, }) {
    const [tab, setTab] = useState(paintHistory.length ? "paint" : "wallcovering");
    const history = tab === "paint" ? paintHistory : wcHistory;
    const sorted = useMemo(() => [...history].sort((a, b) => (b.submittal_number ?? 0) - (a.submittal_number ?? 0)), [history]);
    const [selected, setSelected] = useState(0);
    const entry = sorted[selected];
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack paint-history-modal", role: "dialog", "aria-labelledby": "tx-history-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "tx-history-title", children: "Submittal history" }), _jsx("p", { className: "muted small", children: "Load saved submittal items into the transmittal enclosure list." }), _jsxs("div", { className: "row-gap", children: [_jsxs("button", { type: "button", className: `btn btn-small${tab === "paint" ? " btn-primary" : " btn-secondary"}`, onClick: () => {
                                setTab("paint");
                                setSelected(0);
                            }, children: ["Paint (", paintHistory.length, ")"] }), _jsxs("button", { type: "button", className: `btn btn-small${tab === "wallcovering" ? " btn-primary" : " btn-secondary"}`, onClick: () => {
                                setTab("wallcovering");
                                setSelected(0);
                            }, children: ["Wallcovering (", wcHistory.length, ")"] })] }), !sorted.length ? (_jsxs("p", { className: "muted", children: ["No saved ", tab, " submittals for this job."] })) : (_jsx("div", { className: "paint-history-list", style: { maxHeight: "14rem", overflow: "auto" }, children: _jsx("ul", { children: sorted.map((h, i) => (_jsx("li", { children: _jsx("button", { type: "button", className: `paint-history-item${i === selected ? " active" : ""}`, onClick: () => setSelected(i), children: formatSubmittalHistoryLabel(h) }) }, h.submittal_number))) }) })), _jsxs("div", { className: "row-gap wrap", children: [entry && tab === "paint" && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: () => onAddPaint(entry, false), children: "Append to enclosures" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => onAddPaint(entry, true), children: "Replace enclosures" })] })), entry && tab === "wallcovering" && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: () => onAddWallcovering(entry, false), children: "Append to enclosures" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => onAddWallcovering(entry, true), children: "Replace enclosures" })] })), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Close" })] })] }) }));
}
