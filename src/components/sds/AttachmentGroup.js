import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
function pdfFiles(list) {
    if (!list)
        return [];
    return [...list].filter((file) => file.name.toLowerCase().endsWith(".pdf"));
}
export function AttachmentGroup({ label, files, required, onAdd, onReplace, onRemove, busy = false, replacingIndex = null, sharedPaths, fileExtra, children, }) {
    const [dragOver, setDragOver] = useState(false);
    const hasFile = files.length > 0;
    const emptyRequired = required && !hasFile;
    const stateClass = hasFile
        ? "sds-attach-card--filled"
        : emptyRequired
            ? "sds-attach-card--required-empty"
            : "sds-attach-card--empty";
    function addFromList(list) {
        const next = pdfFiles(list);
        if (next.length)
            onAdd(next);
    }
    function onDrop(event) {
        event.preventDefault();
        event.stopPropagation();
        setDragOver(false);
        if (busy)
            return;
        const next = pdfFiles(event.dataTransfer.files);
        if (next.length)
            onAdd(next);
    }
    return (_jsxs("div", { className: `sds-attach-card ${stateClass}${dragOver ? " sds-attach-card--dragover" : ""}`, onDragEnter: (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!busy)
                setDragOver(true);
        }, onDragOver: (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!busy)
                event.dataTransfer.dropEffect = "copy";
        }, onDragLeave: (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (!event.currentTarget.contains(event.relatedTarget))
                setDragOver(false);
        }, onDrop: onDrop, children: [_jsxs("div", { className: "sds-attach-head", children: [_jsxs("div", { className: "sds-attach-head-main", children: [_jsx("span", { className: "sds-attach-label", children: label }), files.length >= 2 ? _jsxs("span", { className: "sds-attach-count", children: [files.length, " files"] }) : null, required ? _jsx("span", { className: "sds-file-slot-required", children: "Required" }) : null] }), _jsxs("label", { className: `btn btn-secondary btn-small sds-attach-add${busy ? " is-disabled" : ""}`, children: [_jsxs("svg", { width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.4", "aria-hidden": true, children: [_jsx("path", { d: "M12 5v14" }), _jsx("path", { d: "M5 12h14" })] }), busy && replacingIndex === null ? "Uploading…" : "Add file", _jsx("input", { type: "file", accept: "application/pdf", multiple: true, className: "sr-only", disabled: busy, onChange: (event) => {
                                    addFromList(event.target.files);
                                    event.target.value = "";
                                } })] })] }), hasFile ? (_jsx("ul", { className: "sds-attach-files", children: files.map((file, index) => (_jsxs("li", { className: "sds-attach-row", children: [_jsxs("svg", { className: "sds-attach-pdf", width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.8", "aria-hidden": true, children: [_jsx("path", { d: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" }), _jsx("path", { d: "M14 2v6h6" })] }), _jsx("span", { className: "sds-attach-name", title: file.filename || "PDF", children: file.filename || "PDF" }), sharedPaths?.has(file.path.trim()) ? (_jsx("span", { className: "sds-attach-shared", title: "Also used by another product. Removing it here leaves that copy in place.", children: "Shared" })) : null, fileExtra?.(file, index), _jsxs("label", { className: "btn btn-secondary btn-small", children: [replacingIndex === index ? "Uploading…" : "Replace", _jsx("input", { type: "file", accept: "application/pdf", className: "sr-only", disabled: busy, onChange: (event) => {
                                        const next = event.target.files?.[0];
                                        if (next?.name.toLowerCase().endsWith(".pdf"))
                                            onReplace(index, next);
                                        event.target.value = "";
                                    } })] }), _jsx("button", { type: "button", className: "sds-section-icon-btn sds-attach-remove", "aria-label": "Remove file", disabled: busy, onClick: () => onRemove(index), children: _jsxs("svg", { width: "12", height: "12", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", "aria-hidden": true, children: [_jsx("path", { d: "M6 6l12 12" }), _jsx("path", { d: "M18 6 6 18" })] }) })] }, `${file.path}-${index}`))) })) : (_jsx("p", { className: `sds-attach-empty${emptyRequired ? " sds-attach-empty--required" : ""}`, children: "Drop PDFs here or use Add file" })), children] }));
}
