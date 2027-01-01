import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { RevisionNoteField } from "./RevisionNoteField";
import { filterHistoryByScope, formatSubmittalHistoryLabel, nextRevisionNumber, } from "../../lib/submittalHistory";
import { buildRevisionDraftFromHistory } from "../../lib/startRevisionFromHistory";
import { REVISED_SUBMITTAL_TYPES, REVISED_WALLCOVERING_SUBMITTAL_TYPES, } from "../../types/tradeDocuments";
function sortHistory(entries) {
    return [...entries].sort((a, b) => {
        const numDiff = (b.submittal_number ?? 0) - (a.submittal_number ?? 0);
        if (numDiff !== 0)
            return numDiff;
        return (b.revision_number ?? 0) - (a.revision_number ?? 0);
    });
}
function defaultHistoryIndex(sorted, currentDraft) {
    const idx = sorted.findIndex((h) => h.submittal_number === currentDraft.submittal_number);
    return idx >= 0 ? idx : 0;
}
export function StartRevisionFromHistoryModal({ scope, history, currentDraft, onClose, onStart, }) {
    const scopedHistory = useMemo(() => sortHistory(filterHistoryByScope(history, scope)), [history, scope]);
    const [historyIdx, setHistoryIdx] = useState(() => defaultHistoryIndex(scopedHistory, currentDraft));
    const [submittalType, setSubmittalType] = useState("revised");
    const [revisionNote, setRevisionNote] = useState("");
    const [error, setError] = useState(null);
    const baseEntry = scopedHistory[historyIdx];
    const targetSubmittalNum = baseEntry?.submittal_number ?? currentDraft.submittal_number;
    const targetRevisionNum = useMemo(() => nextRevisionNumber(scopedHistory, targetSubmittalNum, currentDraft.submittal_number === targetSubmittalNum ? currentDraft : undefined), [scopedHistory, targetSubmittalNum, currentDraft]);
    const typeOptions = scope === "paint" ? REVISED_SUBMITTAL_TYPES : REVISED_WALLCOVERING_SUBMITTAL_TYPES;
    const title = scope === "paint" ? "Start revision from history" : "Start wallcovering revision from history";
    function onStartRevision() {
        setError(null);
        const entry = scopedHistory[historyIdx];
        if (!entry) {
            setError("Select a source submittal package.");
            return;
        }
        const result = buildRevisionDraftFromHistory(scope, entry, submittalType, revisionNote, scopedHistory, currentDraft);
        if (!result.ok) {
            setError(result.error);
            return;
        }
        onStart(result.draft);
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack revised-submittal-modal", role: "dialog", "aria-labelledby": "start-revision-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "start-revision-title", children: title }), _jsxs("p", { className: "muted small", children: ["Loads a new ", _jsx("strong", { children: "draft" }), " on the submittal tab:", " ", _jsxs("strong", { children: ["Submittal #", String(targetSubmittalNum).padStart(3, "0"), " Rev ", targetRevisionNum] }), ". Edit items there, then issue or download PDF when ready."] }), !scopedHistory.length ? (_jsx("p", { className: "muted small italic", children: "No issued submittals in history yet. Issue a package first." })) : (_jsxs(_Fragment, { children: [_jsxs("section", { className: "stack revised-section", children: [_jsx("p", { className: "paint-col-head", children: "Source submittal package" }), _jsx("select", { value: historyIdx, onChange: (e) => setHistoryIdx(Number(e.target.value)), "aria-label": "Select source submittal package", children: scopedHistory.map((h, i) => (_jsx("option", { value: i, children: formatSubmittalHistoryLabel(h) }, `${h.submittal_number}-${h.revision_number ?? 0}`))) })] }), _jsxs("section", { className: "stack revised-section", children: [_jsx("p", { className: "paint-col-head", children: "Submittal type" }), typeOptions.map((t) => (_jsxs("label", { className: "check revised-type-option", children: [_jsx("input", { type: "radio", name: "start-revision-type", checked: submittalType === t.id, onChange: () => setSubmittalType(t.id) }), _jsxs("span", { children: [_jsx("strong", { children: t.label }), _jsxs("span", { className: "muted small", children: [" \u2014 ", t.hint] })] })] }, t.id)))] }), _jsx(RevisionNoteField, { revisionNumber: targetRevisionNum, value: revisionNote, onChange: setRevisionNote })] })), error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !scopedHistory.length, onClick: onStartRevision, children: "Start revision on submittal tab" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
