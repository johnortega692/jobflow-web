import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { staffContactLabel } from "../../lib/projectStaffSettings";
export function StaffContactSelect({ label, contacts, value, onChange, emptyHint }) {
    return (_jsxs("label", { children: [label, _jsxs("select", { value: value, onChange: (e) => onChange(e.target.value), children: [_jsx("option", { value: "", children: "\u2014 Optional \u2014" }), contacts.map((c) => (_jsx("option", { value: c.id, children: staffContactLabel(c) }, c.id)))] }), !contacts.length && emptyHint ? _jsx("span", { className: "muted small", children: emptyHint }) : null] }));
}
