import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
export function TransmittalCustomLineModal({ showForColumn, onAdd, onClose }) {
    const [description, setDescription] = useState("");
    const [copies, setCopies] = useState("1");
    const [forField, setForField] = useState("");
    function submit() {
        const desc = description.trim();
        if (!desc)
            return;
        onAdd({ description: desc, copies: copies.trim() || "1", for_field: forField.trim() });
        onClose();
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { children: "Add custom enclosure line" }), _jsx("p", { className: "muted small", children: "This line stays on the transmittal only. Add it on the Log tab and leave it Ready, then use From log." }), _jsxs("label", { children: ["Description", _jsx("input", { value: description, onChange: (e) => setDescription(e.target.value), autoFocus: true })] }), _jsxs("div", { className: "row-gap", children: [_jsxs("label", { children: ["Copies", _jsx("input", { value: copies, onChange: (e) => setCopies(e.target.value), style: { width: "4rem" } })] }), showForColumn && (_jsxs("label", { children: ["For", _jsx("input", { value: forField, onChange: (e) => setForField(e.target.value) })] }))] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: submit, children: "Add" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
