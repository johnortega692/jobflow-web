import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { availableTransmittalContracts, hasTransmittalContractSwitch, transmittalPrintInfo, TRANSMITTAL_CONTRACT_LABELS, } from "../../lib/jobInfo";
import { SegmentedControl } from "../SegmentedControl";
export function TradeContractTabs({ project, value, onChange, showJobLabel = false, dataHelp }) {
    if (!hasTransmittalContractSwitch(project))
        return null;
    const contracts = availableTransmittalContracts(project);
    const job = transmittalPrintInfo(project, value);
    return (_jsxs("div", { className: "transmittal-contract-row", "data-help": dataHelp, children: [_jsx("span", { className: "muted small transmittal-contract-label", children: "Contract" }), _jsx(SegmentedControl, { className: "transmittal-contract-tabs", "aria-label": "Contract", options: contracts.map((contract) => ({
                    value: contract,
                    label: TRANSMITTAL_CONTRACT_LABELS[contract],
                })), value: value, onChange: onChange }), showJobLabel && (_jsxs("span", { className: "muted small", children: [job.job_number, job.job_name ? ` · ${job.job_name}` : ""] }))] }));
}
