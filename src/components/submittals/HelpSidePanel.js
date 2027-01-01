import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect } from "react";
export function HelpSidePanel({ title, onClose, children }) {
    useEffect(() => {
        function onKey(event) {
            if (event.key === "Escape")
                onClose();
        }
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);
    return (_jsxs("aside", { className: "help-side-panel", "aria-label": title, children: [_jsxs("div", { className: "help-side-panel-head", children: [_jsx("strong", { children: title }), _jsx("button", { type: "button", className: "help-side-panel-close", "aria-label": "Close help", onClick: onClose, children: "\u00D7" })] }), _jsx("div", { className: "help-side-panel-body", children: children })] }));
}
