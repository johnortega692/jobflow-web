import { jsx as _jsx } from "react/jsx-runtime";
export function CorFlagButton({ on, disabled, onToggle, label = "COR" }) {
    return (_jsx("button", { type: "button", className: `filter-chip project-notes-cor-toggle${on ? " project-notes-cor-toggle--on" : ""}`, "aria-pressed": on, "aria-label": on ? `${label} on` : `Add ${label}`, disabled: disabled, title: on ? "COR badge on. An open COR note shows in Needs attention." : "Turn on to add a COR badge", onClick: onToggle, children: label }));
}
