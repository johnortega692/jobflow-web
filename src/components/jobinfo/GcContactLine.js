import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
function displayContactName(name) {
    const trimmed = name.trim();
    return trimmed.toUpperCase() === "TBD" ? "" : trimmed;
}
export function GcContactLine({ label, name, phone, email }) {
    const displayName = displayContactName(name);
    if (!displayName && !phone && !email)
        return null;
    const parts = [];
    if (displayName)
        parts.push(_jsx("span", { className: "job-dashboard-contact-value", children: displayName }));
    if (phone) {
        parts.push(_jsx("a", { href: `tel:${phone.replace(/[^\d+]/g, "")}`, className: "job-dashboard-contact-link", children: phone }, "phone"));
    }
    if (email) {
        parts.push(_jsx("a", { href: `mailto:${email}`, className: "job-dashboard-contact-link", children: email }, "email"));
    }
    return (_jsxs("p", { className: "job-dashboard-contact muted small", children: [_jsx("span", { className: "job-dashboard-contact-role", children: label }), parts.map((part, i) => (_jsxs("span", { children: [i > 0 && _jsx("span", { className: "job-dashboard-contact-sep", children: " \u00B7 " }), part] }, i)))] }));
}
