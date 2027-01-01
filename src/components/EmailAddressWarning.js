import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { emailListWarning } from "../lib/emailAddressWarning";
export function EmailAddressWarning({ value, compact = false }) {
    const warning = emailListWarning(value);
    if (!warning)
        return null;
    if (compact) {
        return (_jsx("p", { className: "muted small", role: "status", style: { margin: "4px 0 0", color: "var(--warn, #9a6700)" }, children: warning }));
    }
    return (_jsxs("div", { className: "banner banner-warn", role: "status", children: [warning, " You can still save \u2014 fix it if this address should receive mail."] }));
}
