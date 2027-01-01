import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { authFetch } from "../../lib/apiAuth";
import { driveFileDateLabel } from "../../lib/driveFolder";
const DEFAULT_FOLDER = "https://drive.google.com/drive/folders/1F_Cg1YKcDGG6_P_CBzuvIActmXif6Snv?usp=sharing";
const FOLDER_KEY = "jobflow.invoiceDrive.folder";
const DONE_KEY = "jobflow.invoiceDrive.done";
function readDone() {
    try {
        const parsed = JSON.parse(localStorage.getItem(DONE_KEY) ?? "[]");
        return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
    }
    catch {
        return [];
    }
}
function bytesFromBase64(value) {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1)
        bytes[index] = binary.charCodeAt(index);
    return bytes;
}
export function InvoiceDriveQueue({ disabled, activeFileId, onOpen, onFinished }) {
    const [folder, setFolder] = useState(() => localStorage.getItem(FOLDER_KEY) || DEFAULT_FOLDER);
    const [draft, setDraft] = useState(folder);
    const [files, setFiles] = useState([]);
    const [done, setDone] = useState(readDone);
    const [loading, setLoading] = useState(false);
    const [openingId, setOpeningId] = useState(null);
    const [showChecked, setShowChecked] = useState(false);
    const [menuOpen, setMenuOpen] = useState(false);
    const [error, setError] = useState(null);
    const menuButtonRef = useRef(null);
    const menuPanelRef = useRef(null);
    async function load(nextFolder) {
        const link = nextFolder.trim();
        if (!link) {
            setFiles([]);
            setError(null);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const response = await authFetch("/api/drive-folder", {
                method: "POST",
                body: JSON.stringify({ action: "list", folder: link }),
            });
            const body = (await response.json());
            if (!response.ok)
                throw new Error(body.error || "Could not open that Drive folder.");
            setFiles(body.files ?? []);
        }
        catch (cause) {
            setFiles([]);
            setError(cause instanceof Error ? cause.message : "Could not open that Drive folder.");
        }
        finally {
            setLoading(false);
        }
    }
    useEffect(() => {
        if (folder.trim())
            void load(folder);
    }, [folder]);
    function placeMenu() {
        const button = menuButtonRef.current;
        const panel = menuPanelRef.current;
        if (!button || !panel)
            return;
        const rect = button.getBoundingClientRect();
        const width = Math.min(640, window.innerWidth - 24);
        const left = Math.min(Math.max(12, rect.left), window.innerWidth - 12 - width);
        const top = rect.bottom + 6;
        panel.style.left = `${left}px`;
        panel.style.top = `${top}px`;
        panel.style.width = `${width}px`;
        panel.style.maxHeight = `${Math.max(220, Math.min(440, window.innerHeight - top - 12))}px`;
    }
    useEffect(() => {
        if (!menuOpen)
            return;
        placeMenu();
        window.addEventListener("resize", placeMenu);
        window.addEventListener("scroll", placeMenu, true);
        return () => {
            window.removeEventListener("resize", placeMenu);
            window.removeEventListener("scroll", placeMenu, true);
        };
    }, [menuOpen]);
    function saveFolder() {
        const link = draft.trim();
        localStorage.setItem(FOLDER_KEY, link);
        setFolder(link);
    }
    async function openFile(file) {
        if (disabled || openingId)
            return;
        setOpeningId(file.id);
        setError(null);
        try {
            const response = await authFetch("/api/drive-folder", {
                method: "POST",
                body: JSON.stringify({ action: "file", fileId: file.id }),
            });
            const body = (await response.json());
            if (!response.ok || !body.pdfBase64)
                throw new Error(body.error || "Could not open that Drive PDF.");
            const pdf = new File([bytesFromBase64(body.pdfBase64)], file.name, { type: "application/pdf" });
            onOpen(pdf, file.id);
            menuPanelRef.current?.hidePopover();
        }
        catch (cause) {
            setError(cause instanceof Error ? cause.message : "Could not open that Drive PDF.");
        }
        finally {
            setOpeningId(null);
        }
    }
    function hideFile(id) {
        const next = [...new Set([...done, id])].slice(-500);
        localStorage.setItem(DONE_KEY, JSON.stringify(next));
        setDone(next);
        if (id === activeFileId)
            onFinished();
    }
    function showFile(id) {
        const next = done.filter((item) => item !== id);
        localStorage.setItem(DONE_KEY, JSON.stringify(next));
        setDone(next);
    }
    const waiting = files.filter((file) => !done.includes(file.id));
    const checkedCount = files.length - waiting.length;
    const shown = showChecked ? files : waiting;
    const activeName = files.find((file) => file.id === activeFileId)?.name;
    return (_jsxs("div", { className: "read-invoice-drive", children: [_jsxs("button", { ref: menuButtonRef, type: "button", className: `btn btn-secondary btn-sm read-invoice-drive-trigger${menuOpen ? " is-open" : ""}`, popoverTarget: "invoice-drive-menu", "aria-haspopup": "dialog", "aria-expanded": menuOpen, disabled: disabled, children: [loading ? "Invoices…" : waiting.length ? `Invoices · ${waiting.length}` : "Invoices", _jsx("svg", { className: "read-invoice-drive-chevron", viewBox: "0 0 12 12", "aria-hidden": "true", children: _jsx("path", { d: "M2.5 4.5 6 8l3.5-3.5", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" }) })] }), activeName ? _jsx("span", { className: "read-invoice-drive-current", children: activeName }) : null, error && !menuOpen ? _jsx("p", { className: "read-invoice-drive-error", children: error }) : null, _jsxs("div", { id: "invoice-drive-menu", ref: menuPanelRef, className: "read-invoice-drive-panel", popover: "auto", role: "dialog", "aria-label": "Drive invoices", onToggle: (event) => {
                    const open = event.newState === "open";
                    if (open)
                        placeMenu();
                    setMenuOpen(open);
                }, children: [_jsxs("div", { className: "read-invoice-drive-panel-head", children: [_jsx("span", { children: "Check a PDF to hide it. The file stays in Drive." }), checkedCount > 0 ? (_jsx("button", { type: "button", className: "read-invoice-drive-toggle", onClick: () => setShowChecked((value) => !value), children: showChecked ? "Hide checked" : `${checkedCount} checked` })) : null] }), error ? _jsx("p", { className: "read-invoice-drive-error", children: error }) : null, shown.length ? (_jsx("ul", { className: "read-invoice-drive-list", children: shown.map((file) => {
                            const checked = done.includes(file.id);
                            const fileDate = driveFileDateLabel(file);
                            return (_jsxs("li", { className: file.id === activeFileId ? "is-open" : undefined, children: [_jsx("label", { className: "read-invoice-drive-check", children: _jsx("input", { type: "checkbox", checked: checked, disabled: disabled, "aria-label": checked ? `Show ${file.name}` : `Hide ${file.name}`, onChange: () => (checked ? showFile(file.id) : hideFile(file.id)) }) }), _jsxs("button", { type: "button", className: checked ? "is-checked" : undefined, disabled: disabled || openingId != null, onClick: () => void openFile(file), children: [_jsx("span", { className: "read-invoice-drive-name", children: openingId === file.id ? "Opening…" : file.name }), fileDate ? _jsx("span", { className: "read-invoice-drive-date", children: fileDate }) : null] })] }, file.id));
                        }) })) : folder && !loading && !error ? (_jsx("p", { className: "read-invoice-drive-note", children: "No PDFs are waiting." })) : null, _jsxs("details", { className: "read-invoice-drive-folder", children: [_jsx("summary", { children: "Folder" }), _jsxs("div", { className: "read-invoice-drive-row", children: [_jsx("input", { value: draft, onChange: (event) => setDraft(event.target.value), onKeyDown: (event) => {
                                            if (event.key === "Enter")
                                                saveFolder();
                                        }, placeholder: "Google Drive folder link", "aria-label": "Google Drive folder link", disabled: disabled || loading }), _jsx("button", { type: "button", className: "btn btn-sm", disabled: disabled || loading, onClick: saveFolder, children: loading ? "Looking…" : "Use" })] })] })] })] }));
}
