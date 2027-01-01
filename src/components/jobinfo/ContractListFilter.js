import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { availableTransmittalContracts, hasTransmittalContractSwitch, TRANSMITTAL_CONTRACT_LABELS, } from "../../lib/jobInfo";
export function ContractListFilter({ project, value, onChange, label = "Show" }) {
    if (!hasTransmittalContractSwitch(project))
        return null;
    const contracts = availableTransmittalContracts(project);
    return (_jsxs("div", { className: "filter-chips contract-list-filter", role: "group", "aria-label": label, children: [_jsx("span", { className: "muted small filter-chips-label", children: label }), _jsx("button", { type: "button", className: `filter-chip${value === "all" ? " filter-chip--active" : ""}`, "aria-pressed": value === "all", onClick: () => onChange("all"), children: "All" }), contracts.map((contract) => (_jsx("button", { type: "button", className: `filter-chip${value === contract ? " filter-chip--active" : ""}`, "aria-pressed": value === contract, onClick: () => onChange(contract), children: TRANSMITTAL_CONTRACT_LABELS[contract] }, contract)))] }));
}
