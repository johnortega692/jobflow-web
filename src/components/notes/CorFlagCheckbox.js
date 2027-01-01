import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function CorFlagCheckbox({ on, disabled, onToggle }) {
    return (_jsxs("label", { className: "project-notes-cor-check", title: "Turn on to add a COR badge. An open COR note shows in Needs attention.", children: [_jsx("input", { type: "checkbox", checked: on, disabled: disabled, onChange: onToggle }), "COR badge"] }));
}
