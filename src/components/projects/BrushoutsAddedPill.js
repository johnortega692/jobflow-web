import { jsx as _jsx } from "react/jsx-runtime";
export function BrushoutsAddedPill({ added }) {
    return (_jsx("span", { className: `project-submittal-pill ${added ? "project-submittal-pill--added" : "project-submittal-pill--neutral"}`, children: added ? "Added" : "Not added" }));
}
