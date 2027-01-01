import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Switch-style toggle for the stepper extras slot (occasional flags, not stages). */
export function FlagSwitch({ label, checked, onChange, tone, disabled }) {
    return (_jsxs("button", { type: "button", role: "switch", "aria-checked": checked, disabled: disabled, className: `flag-switch flag-switch--${tone}${checked ? " flag-switch--on" : ""}`, onClick: () => onChange(!checked), children: [_jsx("span", { className: "flag-switch-track", "aria-hidden": true, children: _jsx("span", { className: "flag-switch-knob" }) }), _jsx("span", { className: "flag-switch-label", children: label })] }));
}
/** Numbered stage pills: done = green, current = accent, todo = muted. */
export function StageStepper({ items, ariaLabel, disabled, onSelect }) {
    return (_jsx("div", { className: "wc-stage-stepper", role: "group", "aria-label": ariaLabel, children: items.map((item, i) => (_jsxs("button", { type: "button", className: `wc-stage-step wc-stage-step--${item.state}`, "aria-pressed": item.state === "current", title: item.title ?? item.label, disabled: disabled, onClick: () => onSelect(item.key), children: [_jsx("span", { className: "wc-stage-step-num", children: i + 1 }), _jsx("span", { className: "wc-stage-step-label", children: item.label })] }, item.key))) }));
}
