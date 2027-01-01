import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { SUBMITTAL_ISSUE_STATUSES } from "../../types/tradeDocuments";
export function SubmittalIssueStatusSelect({ value, onChange, disabled }) {
    return (_jsxs("label", { children: ["Issue status", _jsx("select", { value: value, disabled: disabled, onChange: (e) => onChange(e.target.value), children: SUBMITTAL_ISSUE_STATUSES.map((s) => (_jsx("option", { value: s.id, children: s.label }, s.id))) })] }));
}
