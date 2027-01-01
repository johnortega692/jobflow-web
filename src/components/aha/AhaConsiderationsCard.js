import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { SegmentedControl } from "../SegmentedControl";
import { AHA_CONSIDERATIONS, orderConsiderations } from "../../lib/aha/considerations";
import { combinedPpe, ppeKey } from "../../lib/aha/ppe";
const YES_NO = [
    { value: "yes", label: "Yes" },
    { value: "no", label: "No" },
];
export function AhaConsiderationsCard({ selected, standardPpe, extraPpe, disabled, onChange, onExtraPpe }) {
    const marked = new Set(selected);
    const yesCount = AHA_CONSIDERATIONS.filter((item) => marked.has(item.key)).length;
    const [ppeDraft, setPpeDraft] = useState("");
    const standardKeys = new Set(standardPpe.map(ppeKey));
    const extras = extraPpe.filter((item) => item.trim() && !standardKeys.has(ppeKey(item)));
    const shown = combinedPpe(standardPpe, extras);
    function setKey(key, yes) {
        const next = yes ? [...selected, key] : selected.filter((item) => item !== key);
        onChange(orderConsiderations(next));
    }
    function addPpe() {
        const next = ppeDraft.trim();
        setPpeDraft("");
        if (!next || shown.some((item) => ppeKey(item) === ppeKey(next)))
            return;
        onExtraPpe([...extras, next]);
    }
    function onPpeKey(event) {
        if (event.key !== "Enter")
            return;
        event.preventDefault();
        addPpe();
    }
    return (_jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "row-between", children: [_jsx("h3", { children: "Safety & health considerations" }), _jsxs("span", { className: "muted small", children: [yesCount, " marked Yes"] })] }), _jsx("div", { className: `aha-considerations${disabled ? " aha-considerations--locked" : ""}`, children: AHA_CONSIDERATIONS.map((item) => {
                    const yes = marked.has(item.key);
                    return (_jsxs("div", { className: "aha-consideration", children: [_jsx("span", { className: "aha-consideration-label", children: item.label }), _jsx(SegmentedControl, { className: `aha-yesno${yes ? "" : " aha-yesno--no"}`, "aria-label": item.label, options: YES_NO, value: yes ? "yes" : "no", onChange: (value) => {
                                    if (!disabled)
                                        setKey(item.key, value === "yes");
                                } })] }, item.key));
                }) }), _jsxs("div", { className: "stack", children: [_jsx("span", { className: "muted small", children: "Required PPE" }), _jsx("div", { className: "paint-spec-sections-chips", role: "list", "aria-label": "Required PPE", children: shown.map((item) => {
                            const locked = standardKeys.has(ppeKey(item));
                            return (_jsxs("span", { className: "paint-spec-chip", role: "listitem", children: [_jsx("span", { className: "paint-spec-chip-label", children: item }), locked ? null : (_jsx("button", { type: "button", className: "paint-spec-chip-remove", "aria-label": `Remove ${item}`, disabled: disabled, onClick: () => onExtraPpe(extras.filter((extra) => ppeKey(extra) !== ppeKey(item))), children: "\u2715" }))] }, ppeKey(item)));
                        }) }), _jsx("input", { value: ppeDraft, disabled: disabled, placeholder: "Add PPE for this AHA", "aria-label": "Add required PPE", onChange: (event) => setPpeDraft(event.target.value), onKeyDown: onPpeKey, onBlur: addPpe })] })] }));
}
