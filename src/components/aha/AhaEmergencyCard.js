import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function AhaEmergencyCard({ info, projectAddress, disabled, onChange, onCommit }) {
    const addressShown = info.site_address_override.trim() || projectAddress;
    function commit(next) {
        onChange(next);
        onCommit(next);
    }
    function patch(next, save) {
        const updated = { ...info, ...next };
        onChange(updated);
        if (save)
            onCommit(updated);
    }
    function patchContact(index, next, save) {
        patch({
            emergency_contacts: info.emergency_contacts.map((row, rowIndex) => rowIndex === index ? { ...row, ...next } : row),
        }, save);
    }
    return (_jsxs("section", { className: "card stack rfi-editor-rail-card", children: [_jsxs("div", { children: [_jsx("h3", { children: "Emergency info" }), _jsx("p", { className: "muted small", children: "Shared by all JHAs on this job" })] }), _jsxs("label", { className: "aha-field", children: ["Site address", _jsx("input", { value: addressShown, disabled: disabled, onChange: (event) => patch({ site_address_override: event.target.value }, false), onBlur: (event) => {
                            const value = event.target.value.trim();
                            commit({ ...info, site_address_override: value && value !== projectAddress.trim() ? value : "" });
                        } })] }), _jsxs("label", { className: "aha-field", children: ["Nearest hospital", _jsx("input", { value: info.nearest_hospital, disabled: disabled, onChange: (event) => patch({ nearest_hospital: event.target.value }, false), onBlur: () => commit(info) })] }), _jsxs("label", { className: "aha-field", children: ["Occupational clinic", _jsx("input", { value: info.occupational_clinic, disabled: disabled, onChange: (event) => patch({ occupational_clinic: event.target.value }, false), onBlur: () => commit(info) })] }), _jsxs("div", { className: "stack", children: [_jsx("span", { className: "aha-field", children: "Emergency contacts" }), info.emergency_contacts.map((contact, index) => (_jsxs("div", { className: "aha-contact-row", children: [_jsx("input", { value: contact.name, placeholder: "Name", "aria-label": `Contact ${index + 1} name`, disabled: disabled, onChange: (event) => patchContact(index, { name: event.target.value }, false), onBlur: () => commit(info) }), _jsx("input", { value: contact.role, placeholder: "Role", "aria-label": `Contact ${index + 1} role`, disabled: disabled, onChange: (event) => patchContact(index, { role: event.target.value }, false), onBlur: () => commit(info) }), _jsx("input", { value: contact.phone, placeholder: "Phone", "aria-label": `Contact ${index + 1} phone`, disabled: disabled, onChange: (event) => patchContact(index, { phone: event.target.value }, false), onBlur: () => commit(info) }), _jsx("button", { type: "button", className: "aha-row-delete", "aria-label": `Remove contact ${index + 1}`, disabled: disabled, onClick: () => commit({
                                    ...info,
                                    emergency_contacts: info.emergency_contacts.filter((_, rowIndex) => rowIndex !== index),
                                }), children: "\u00D7" })] }, index))), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: disabled, onClick: () => onChange({ ...info, emergency_contacts: [...info.emergency_contacts, { name: "", role: "", phone: "" }] }), children: "+ Add contact" })] }), _jsxs("label", { className: "aha-field", children: ["Muster point", _jsx("input", { value: info.muster_point, disabled: disabled, onChange: (event) => patch({ muster_point: event.target.value }, false), onBlur: () => commit(info) })] })] }));
}
