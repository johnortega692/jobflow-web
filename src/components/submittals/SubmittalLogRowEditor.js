import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { DateInput } from "../DateInput";
import { SUBMITTAL_RESULTS, SUBMITTAL_SCOPES, SUBMITTAL_STATUSES, SUBMITTAL_TYPES, } from "../../types/database";
import { formatLogRevision, lineNumberInUse, logRevisionNumber, normalizeLogRow } from "../../lib/submittalLogHelpers";
export function SubmittalLogRowEditor({ title, row, existingRows, onSave, onClose, onDelete, onMarkSubmitted, }) {
    const [draft, setDraft] = useState(() => normalizeLogRow(row));
    const [error, setError] = useState(null);
    function patch(partial) {
        setDraft((d) => normalizeLogRow({ ...d, ...partial, id: d.id }));
    }
    function validatedRow() {
        const normalized = normalizeLogRow({ ...draft, id: row.id || draft.id });
        if (!normalized.line_number.trim()) {
            setError("Line # is required.");
            return null;
        }
        if (lineNumberInUse(existingRows, normalized.line_number, row.id || undefined)) {
            setError(`Line #${normalized.line_number} is already used.`);
            return null;
        }
        return normalized;
    }
    function submit() {
        const normalized = validatedRow();
        if (normalized)
            onSave(normalized);
    }
    function markSubmitted() {
        const normalized = validatedRow();
        if (normalized)
            onMarkSubmitted?.(normalized);
    }
    function remove() {
        const normalized = normalizeLogRow({ ...draft, id: row.id || draft.id });
        if (!window.confirm(`Delete log row #${normalized.line_number}?`))
            return;
        onDelete?.(normalized);
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack submittal-log-editor", role: "dialog", "aria-labelledby": "submittal-log-editor-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "submittal-log-editor-title", children: title }), _jsxs("div", { className: "grid-2", children: [_jsxs("label", { children: ["Line #", _jsx("input", { value: draft.line_number, onChange: (e) => patch({ line_number: e.target.value }) })] }), _jsxs("label", { children: ["SECTION", _jsx("input", { value: draft.section, onChange: (e) => patch({ section: e.target.value }) })] }), _jsxs("label", { children: ["SCOPE", _jsx("select", { value: draft.scope, onChange: (e) => patch({ scope: e.target.value }), children: SUBMITTAL_SCOPES.map((s) => (_jsx("option", { value: s, children: s || "—" }, s || "blank"))) })] }), _jsxs("label", { children: ["SUBMITTAL", _jsx("select", { value: draft.submittal_type, onChange: (e) => patch({ submittal_type: e.target.value }), children: SUBMITTAL_TYPES.map((t) => (_jsx("option", { value: t, children: t || "—" }, t || "blank"))) })] }), _jsxs("label", { children: ["Rev", _jsx("input", { value: formatLogRevision(draft.revision_number), onChange: (e) => patch({ revision_number: logRevisionNumber(Number.parseInt(e.target.value, 10)) }), inputMode: "numeric" })] }), _jsxs("label", { children: ["Status", _jsx("select", { value: draft.status, onChange: (e) => patch({ status: e.target.value }), children: SUBMITTAL_STATUSES.map((s) => (_jsx("option", { value: s, children: s }, s))) })] }), _jsxs("label", { children: ["SUBMIT", _jsx(DateInput, { value: draft.submit_date, onChange: (v) => patch({ submit_date: v }) })] }), _jsxs("label", { children: ["RETURN", _jsx(DateInput, { value: draft.return_date, onChange: (v) => patch({ return_date: v }) })] }), _jsxs("label", { children: ["RESULT", _jsx("select", { value: draft.result, onChange: (e) => patch({ result: e.target.value }), children: SUBMITTAL_RESULTS.map((r) => (_jsx("option", { value: r, children: r || "—" }, r || "blank"))) })] }), _jsxs("label", { children: ["Trans #", _jsx("input", { value: draft.transmittal_number, onChange: (e) => patch({ transmittal_number: e.target.value }) })] }), _jsxs("label", { children: ["Revises line #", _jsx("input", { value: draft.revises_line, onChange: (e) => patch({ revises_line: e.target.value }) })] }), _jsxs("label", { children: ["Trade submittal #", _jsx("input", { value: draft.trade_submittal_number, onChange: (e) => patch({ trade_submittal_number: e.target.value }) })] })] }), _jsxs("label", { children: ["NOTES", _jsx("textarea", { rows: 3, value: draft.notes, onChange: (e) => patch({ notes: e.target.value }) })] }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: submit, children: "Save row" }), onMarkSubmitted && (_jsx("button", { type: "button", className: "btn btn-warning", onClick: markSubmitted, children: "Mark Submitted" })), onDelete && (_jsx("button", { type: "button", className: "btn btn-secondary", onClick: remove, children: "Delete" })), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
