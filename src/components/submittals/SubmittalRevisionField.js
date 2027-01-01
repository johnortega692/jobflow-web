import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Compact read-only revision + optional “next revision” action beside the field. */
export function SubmittalRevisionField({ revisionNumber, locked, onCreateNextRevision }) {
    return (_jsxs("div", { className: "submittal-revision-row", children: [_jsxs("label", { className: "submittal-revision-label", children: ["Revision", _jsx("input", { type: "number", className: "submittal-revision-input", min: 0, value: revisionNumber, readOnly: true, "aria-readonly": true })] }), locked && onCreateNextRevision && (_jsx("button", { type: "button", className: "btn btn-secondary btn-small submittal-revision-next-btn", onClick: onCreateNextRevision, children: "Create next revision" }))] }));
}
