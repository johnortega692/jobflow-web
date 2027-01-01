import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { ContractListFilter } from "../jobinfo/ContractListFilter";
import { formatTransmittalHistoryDetail, formatTransmittalHistoryLabel, } from "../../lib/transmittalSendHistory";
import { hasTransmittalContractSwitch } from "../../lib/jobInfo";
import { normalizeTransmittal } from "../../types/tradeDocuments";
export function TransmittalSentHistoryModal({ project, history, onLoadSnapshot, onClose }) {
    const showContract = hasTransmittalContractSwitch(project);
    const [contractFilter, setContractFilter] = useState("all");
    const filteredHistory = useMemo(() => {
        if (contractFilter === "all")
            return history;
        return history.filter((entry) => (entry.contract ?? "paint") === contractFilter);
    }, [contractFilter, history]);
    const [selectedId, setSelectedId] = useState(filteredHistory[0]?.id ?? "");
    useEffect(() => {
        setSelectedId(filteredHistory[0]?.id ?? "");
    }, [filteredHistory]);
    const selected = filteredHistory.find((h) => h.id === selectedId);
    function onLoad() {
        if (!selected)
            return;
        if (!window.confirm(`Load transmittal ${selected.transmittal_number} into the current draft? Unsaved changes will be replaced.`)) {
            return;
        }
        onLoadSnapshot(selected);
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack transmittal-sent-history-modal", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { children: "Transmittal history" }), _jsx("p", { className: "muted small", children: "Past transmittals downloaded from this project. Select one to review details or reload into the draft." }), _jsx(ContractListFilter, { project: project, value: contractFilter, onChange: setContractFilter }), !history.length ? (_jsx("p", { className: "muted", children: "No transmittals generated yet." })) : filteredHistory.length === 0 ? (_jsx("p", { className: "muted", children: "No transmittals for this contract yet." })) : (_jsxs("div", { className: "transmittal-sent-history-body", children: [_jsx("ul", { className: "transmittal-sent-history-list", role: "listbox", children: filteredHistory.map((entry) => (_jsx("li", { children: _jsx("button", { type: "button", role: "option", "aria-selected": entry.id === selectedId, className: `transmittal-sent-history-item${entry.id === selectedId ? " selected" : ""}`, onClick: () => setSelectedId(entry.id), children: formatTransmittalHistoryLabel(entry, { showContract: showContract }) }) }, entry.id))) }), selected && (_jsxs("div", { className: "transmittal-sent-history-detail muted small", children: [_jsx("pre", { className: "transmittal-sent-history-pre", children: formatTransmittalHistoryDetail(selected, { showContract: showContract }) }), _jsxs("p", { children: [_jsx("strong", { children: "Remarks:" }), " ", selected.snapshot.remarks.trim() || "—"] }), _jsxs("p", { children: [_jsx("strong", { children: "To:" }), " ", selected.snapshot.to_name.trim() || "—", selected.snapshot.gc_name.trim() ? ` · ${selected.snapshot.gc_name.trim()}` : ""] })] }))] })), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !selected, onClick: onLoad, children: "Load into draft" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Close" })] })] }) }));
}
export function transmittalFromHistoryEntry(entry) {
    return normalizeTransmittal(entry.snapshot);
}
