import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { PROJECT_STARTUP_OPTIONAL_STEPS } from "../../config/projectStartupOptionalSteps";
import { newCustomOptionalStepId, } from "../../lib/projectStartupOptional";
export function StartupOptionalStepsSection({ value, onChange }) {
    const [customLabel, setCustomLabel] = useState("");
    function toggleCatalog(id, checked) {
        const enabled = checked
            ? [...new Set([...value.enabled, id])]
            : value.enabled.filter((x) => x !== id);
        onChange({ ...value, enabled });
    }
    function addCustom() {
        const label = customLabel.trim();
        if (!label)
            return;
        const id = newCustomOptionalStepId(label);
        onChange({
            ...value,
            custom: [...value.custom, { id, label }],
        });
        setCustomLabel("");
    }
    function removeCustom(id) {
        const { [id]: _removed, ...restChecked } = value.checked;
        onChange({
            ...value,
            custom: value.custom.filter((c) => c.id !== id),
            checked: restChecked,
        });
    }
    const enabledCount = value.enabled.length + value.custom.length;
    return (_jsxs("details", { className: "job-section card stack", open: enabledCount > 0, children: [_jsx("summary", { className: "job-section-summary", children: _jsx("h3", { children: "Additional startup checklist" }) }), _jsx("p", { className: "muted small", style: { marginTop: 0 }, children: "Turn on tasks for this job. Enabled items appear on the project dashboard startup checklist for check-off \u2014 separate from the standard startup steps." }), _jsx("div", { className: "startup-optional-catalog stack", children: PROJECT_STARTUP_OPTIONAL_STEPS.map((step) => (_jsxs("label", { className: "checkbox-row startup-optional-row", children: [_jsx("input", { type: "checkbox", checked: value.enabled.includes(step.id), onChange: (e) => toggleCatalog(step.id, e.target.checked) }), step.label] }, step.id))) }), value.custom.length > 0 && (_jsxs("div", { className: "stack", children: [_jsx("p", { className: "paint-col-head", children: "Custom tasks" }), _jsx("ul", { className: "startup-optional-custom-list", children: value.custom.map((row) => (_jsxs("li", { className: "startup-optional-custom-item row-between wrap gap", children: [_jsx("span", { children: row.label }), _jsx("button", { type: "button", className: "btn btn-ghost btn-small", onClick: () => removeCustom(row.id), children: "Remove" })] }, row.id))) })] })), _jsxs("div", { className: "row-gap wrap", children: [_jsx("input", { value: customLabel, onChange: (e) => setCustomLabel(e.target.value), placeholder: "Add custom task\u2026", onKeyDown: (e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                addCustom();
                            }
                        } }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: addCustom, disabled: !customLabel.trim(), children: "Add task" })] })] }));
}
