import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { formatDateDisplay, isoDateToDisplay, toIsoDateValue } from "../lib/dateInputUtils";
function CalendarPlusIcon() {
    return (_jsxs("svg", { xmlns: "http://www.w3.org/2000/svg", width: "24", height: "24", viewBox: "0 0 24 24", fill: "none", stroke: "#ffffff", strokeWidth: "1", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: [_jsx("path", { stroke: "none", d: "M0 0h24v24H0z", fill: "none" }), _jsx("path", { d: "M12.5 21h-6.5a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v5" }), _jsx("path", { d: "M16 3v4" }), _jsx("path", { d: "M8 3v4" }), _jsx("path", { d: "M4 11h16" }), _jsx("path", { d: "M16 19h6" }), _jsx("path", { d: "M19 16v6" })] }));
}
/** Native calendar picker; stores values as MM/DD/YYYY (or keeps unparseable text). */
export function DateInput({ value, onChange, id, className, disabled, placeholder, todayButton = false, }) {
    const iso = toIsoDateValue(value);
    const input = (_jsx("input", { id: id, type: "date", className: className ?? "date-input", disabled: disabled, title: value || placeholder || "Pick a date", value: iso, onChange: (e) => {
            const next = e.target.value;
            onChange(next ? isoDateToDisplay(next) : "");
        } }));
    if (!todayButton)
        return input;
    return (_jsxs("div", { className: "date-input-row", children: [input, _jsx("button", { type: "button", className: "date-today-btn", disabled: disabled, title: "Set to today", "aria-label": "Set to today", onClick: () => onChange(formatDateDisplay(new Date())), children: _jsx(CalendarPlusIcon, {}) })] }));
}
