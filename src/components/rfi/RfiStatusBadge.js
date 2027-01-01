import { jsx as _jsx } from "react/jsx-runtime";
import { normalizeRfiStatus } from "../../lib/rfiStatus";
export function RfiStatusBadge({ status }) {
    const label = normalizeRfiStatus(status);
    return (_jsx("span", { className: `rfi-status-badge rfi-status-badge--${label.toLowerCase()}`, children: label }));
}
