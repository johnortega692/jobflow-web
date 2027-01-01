import { jsx as _jsx } from "react/jsx-runtime";
import { useHelpFrame } from "./HelpFrame";
export function HelpButton({ helpId }) {
    const { openId, toggle } = useHelpFrame();
    const open = openId === helpId;
    return (_jsx("button", { type: "button", className: `help-button${open ? " is-on" : ""}`, "aria-label": "Help", "aria-expanded": open, title: "Help", onClick: () => toggle(helpId), children: "?" }));
}
