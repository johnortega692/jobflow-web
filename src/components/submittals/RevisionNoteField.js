import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { shouldShowRevisionNote } from "../../lib/printCore";
export function RevisionNoteField({ revisionNumber, value, onChange, submittalType }) {
    if (!shouldShowRevisionNote(revisionNumber, submittalType))
        return null;
    return (_jsxs("label", { className: "stack revision-note-field", children: [_jsxs("span", { children: ["Revision Note", " ", _jsx("span", { className: "muted small", children: "(optional \u2014 explains why this revision was created)" })] }), _jsx("textarea", { rows: 2, value: value, onChange: (e) => onChange(e.target.value), placeholder: "Updated color selections per design team review dated 06/18/2026." })] }));
}
