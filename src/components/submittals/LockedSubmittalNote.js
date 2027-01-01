import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { SUBMITTAL_ISSUE_STATUSES } from "../../types/tradeDocuments";
export function LockedSubmittalNote({ status, onCreateNextRevision }) {
    const label = SUBMITTAL_ISSUE_STATUSES.find((item) => item.id === status)?.label ?? status.replace(/_/g, " ");
    return (_jsxs("p", { className: "paint-submittal-lock-note", children: [_jsxs("svg", { width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": true, children: [_jsx("rect", { x: "5", y: "11", width: "14", height: "9", rx: "1.5" }), _jsx("path", { d: "M8 11V8a4 4 0 0 1 8 0v3" })] }), _jsxs("span", { children: [_jsx("strong", { children: label }), " · Items are locked. ", onCreateNextRevision ? (_jsx("button", { type: "button", className: "paint-submittal-lock-note-link", onClick: onCreateNextRevision, children: "Create next revision" })) : ("Create next revision"), " to change them"] })] }));
}
