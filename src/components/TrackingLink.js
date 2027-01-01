import { jsx as _jsx } from "react/jsx-runtime";
import { trackingLink } from "../lib/trackingLink";
export function TrackingLink({ value, className }) {
    const text = value.trim();
    const link = trackingLink(text);
    if (!text)
        return null;
    if (!link)
        return _jsx("span", { title: text, children: text });
    const where = link.carrier === "Google" ? "Google" : link.carrier;
    return (_jsx("a", { className: className, href: link.url, target: "_blank", rel: "noopener noreferrer", title: `Open tracking on ${where}`, children: text }));
}
