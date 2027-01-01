import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useRef, useState } from "react";
import { isRfiAttachmentFile, removeRfiAttachment, uploadRfiAttachment, } from "../../lib/rfiFileStorage";
export function RfiAttachmentsSection({ projectId, rfiId, form, setField, onFilesPersisted, onError, }) {
    const inputRef = useRef(null);
    const [dragOver, setDragOver] = useState(false);
    const [busy, setBusy] = useState(false);
    const [selectedId, setSelectedId] = useState(null);
    async function addFiles(fileList) {
        if (!fileList?.length)
            return;
        const incoming = Array.from(fileList);
        const accepted = incoming.filter(isRfiAttachmentFile);
        if (!accepted.length) {
            onError("Attach PDF, JPG, or PNG files only.");
            return;
        }
        if (accepted.length < incoming.length) {
            onError("Some files were skipped — only PDF, JPG, and PNG are supported.");
        }
        setBusy(true);
        onError("");
        try {
            const uploaded = [];
            for (const file of accepted) {
                const id = crypto.randomUUID();
                const { path, filename } = await uploadRfiAttachment(projectId, rfiId, id, file);
                uploaded.push({ id, filename, storage_path: path });
            }
            const next = [...form.attached_files, ...uploaded];
            setField("attached_files", next);
            await onFilesPersisted(next);
        }
        catch (e) {
            onError(e instanceof Error ? e.message : "Upload failed");
        }
        finally {
            setBusy(false);
            if (inputRef.current)
                inputRef.current.value = "";
        }
    }
    async function removeSelected() {
        const file = form.attached_files.find((f) => f.id === selectedId);
        if (!file)
            return;
        setBusy(true);
        onError("");
        try {
            await removeRfiAttachment(file.storage_path);
            const next = form.attached_files.filter((f) => f.id !== file.id);
            setField("attached_files", next);
            setSelectedId(null);
            await onFilesPersisted(next);
        }
        catch (e) {
            onError(e instanceof Error ? e.message : "Could not remove file");
        }
        finally {
            setBusy(false);
        }
    }
    function onDragEnter(e) {
        e.preventDefault();
        e.stopPropagation();
        if (!busy)
            setDragOver(true);
    }
    function onDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        if (!busy)
            e.dataTransfer.dropEffect = "copy";
    }
    function onDragLeave(e) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.currentTarget.contains(e.relatedTarget))
            setDragOver(false);
    }
    function onDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        setDragOver(false);
        if (busy)
            return;
        void addFiles(e.dataTransfer.files);
    }
    return (_jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Attachments" }), _jsxs("div", { className: "rfi-attachments-layout", children: [_jsxs("div", { className: "rfi-attachments-checks stack", children: [_jsx("p", { className: "muted small", children: "Listed on PDF" }), _jsxs("div", { className: "rfi-chip-row rfi-attachments-chip-row", role: "group", "aria-label": "Listed on PDF", children: [[
                                        { key: "attach_photos", label: "Field photo(s)" },
                                        { key: "attach_markup", label: "Marked-up PDF / clouded drawing" },
                                        { key: "attach_submittal", label: "Submittal / product data sheet" },
                                    ].map(({ key, label }) => {
                                        const selected = form[key];
                                        return (_jsxs("button", { type: "button", className: `rfi-chip${selected ? " rfi-chip--selected" : ""}`, "aria-pressed": selected, onClick: () => setField(key, !selected), children: [selected ? _jsx("span", { className: "rfi-chip-check", "aria-hidden": "true", children: "\u2713" }) : null, label] }, key));
                                    }), _jsx("input", { className: "rfi-attachments-other-input", value: form.attach_other, onChange: (e) => setField("attach_other", e.target.value), placeholder: "Other attachment note", "aria-label": "Other attachment note" })] })] }), _jsxs("div", { className: "rfi-attachments-upload stack", children: [_jsxs("div", { className: "row-between wrap", children: [_jsx("p", { className: "muted small", children: "Upload files (appended as pages in PDF)" }), _jsxs("div", { className: "row-gap", children: [_jsx("input", { ref: inputRef, type: "file", accept: ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png", multiple: true, className: "sr-only", onChange: (e) => void addFiles(e.target.files) }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: busy, onClick: () => inputRef.current?.click(), children: "Browse\u2026" }), selectedId && (_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: busy, onClick: () => void removeSelected(), children: "Remove selected" }))] })] }), _jsx("div", { className: `rfi-attachments-drop${dragOver ? " rfi-attachments-drop-dragover" : ""}${form.attached_files.length ? " rfi-attachments-drop-has-files" : ""}`, tabIndex: 0, onDragEnter: onDragEnter, onDragOver: onDragOver, onDragLeave: onDragLeave, onDrop: onDrop, onClick: () => {
                                    if (!busy && !form.attached_files.length)
                                        inputRef.current?.click();
                                }, onKeyDown: (e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        e.preventDefault();
                                        inputRef.current?.click();
                                    }
                                }, role: "button", "aria-label": "Drop PDF or image files here, or browse to attach", children: busy ? (_jsx("p", { className: "muted small", children: "Uploading\u2026" })) : form.attached_files.length ? (_jsx("ul", { className: "rfi-attachments-list", children: form.attached_files.map((file) => (_jsx("li", { children: _jsxs("label", { className: "check rfi-attachments-list-item", children: [_jsx("input", { type: "radio", name: "rfi-attachment", checked: selectedId === file.id, onChange: () => setSelectedId(file.id), onClick: (e) => e.stopPropagation() }), _jsx("span", { className: "rfi-attachments-filename", children: file.filename })] }) }, file.id))) })) : (_jsxs(_Fragment, { children: [_jsx("strong", { children: "Drop files here" }), _jsx("span", { className: "muted small", children: "PDF, JPG, or PNG \u2014 or click to browse" })] })) })] })] })] }));
}
