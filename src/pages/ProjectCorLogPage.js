import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useLetterhead } from "../contexts/LetterheadContext";
import { resolveDisplayCompanyName } from "../lib/displayCompanyName";
import { COR_SITS, corLogHours, corLogStatusLabel, draftFromRow, prepareCorSave, } from "../lib/corLog";
import { parseCorExcel } from "../lib/corExcel";
import { downloadCorLogPdf } from "../lib/corLogPdf";
import { addCor, deleteCor, importParsedCor, listCors, saveCor } from "../lib/corLogService";
import { formatSubmittalDisplayDate } from "../lib/dateInputUtils";
import { formatMoney } from "../lib/workOrderCalc";
import "./ProjectCorLogPage.css";
function moneyCell(value) {
    return value == null ? "—" : formatMoney(value);
}
function hoursCell(value) {
    return value == null ? "—" : corLogHours(value);
}
function totalOf(values) {
    const numbers = values.filter((value) => value != null);
    if (!numbers.length)
        return null;
    return Math.round(numbers.reduce((sum, value) => sum + value, 0) * 100) / 100;
}
export function ProjectCorLogPage() {
    const { project, projectId } = useOutletContext();
    const { branding, settings } = useLetterhead();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [draft, setDraft] = useState(null);
    const [busy, setBusy] = useState(false);
    const [pdfBusy, setPdfBusy] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [notice, setNotice] = useState(null);
    const fileInputRef = useRef(null);
    const selected = rows.find((row) => row.id === selectedId) ?? null;
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        listCors(projectId)
            .then((next) => {
            if (!cancelled)
                setRows(next);
        })
            .catch((err) => {
            if (!cancelled)
                setError(err instanceof Error ? err.message : "Could not load the COR log.");
        })
            .finally(() => {
            if (!cancelled)
                setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [projectId]);
    function selectRow(row) {
        setSelectedId(row.id);
        setDraft(draftFromRow(row));
        setError(null);
    }
    async function onAdd() {
        setBusy(true);
        setError(null);
        try {
            const row = await addCor(projectId, rows.map((item) => item.sequence));
            setRows((prev) => [...prev, row].sort((a, b) => a.sequence - b.sequence));
            selectRow(row);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not add a COR.");
        }
        finally {
            setBusy(false);
        }
    }
    function closeEditor() {
        setSelectedId(null);
        setDraft(null);
    }
    async function onSave() {
        if (!selected || !draft)
            return;
        const current = draftFromRow(selected);
        const unchanged = Object.keys(current).every((key) => current[key] === draft[key]);
        if (unchanged) {
            setError(null);
            closeEditor();
            return;
        }
        const prepared = prepareCorSave(draft, selected.stopClearedAt);
        if (!prepared.ok) {
            setError(prepared.error);
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const saved = await saveCor(projectId, selected.id, selected.corNumber, prepared.fields);
            setRows((prev) => prev.map((row) => (row.id === saved.id ? saved : row)));
            closeEditor();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not save the COR.");
        }
        finally {
            setBusy(false);
        }
    }
    async function onDelete() {
        if (!selected)
            return;
        if (!window.confirm(`Delete ${selected.corNumber}? The next number will not reuse it.`))
            return;
        setBusy(true);
        setError(null);
        try {
            await deleteCor(projectId, selected.id, selected.corNumber);
            setRows((prev) => prev.filter((row) => row.id !== selected.id));
            setSelectedId(null);
            setDraft(null);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not delete the COR.");
        }
        finally {
            setBusy(false);
        }
    }
    async function importFiles(fileList) {
        const files = [...fileList].filter((file) => /\.xls[xm]?$/i.test(file.name));
        if (!files.length) {
            setError("Drop a COR Excel file (.xls or .xlsx).");
            return;
        }
        setBusy(true);
        setError(null);
        setNotice(null);
        let current = rows;
        const notes = [];
        const problems = [];
        let last = null;
        for (const file of files) {
            try {
                const parsed = parseCorExcel(await file.arrayBuffer());
                const existing = current.find((row) => row.sequence === parsed.sequence);
                const saved = await importParsedCor(projectId, existing, parsed);
                current = existing
                    ? current.map((row) => (row.id === saved.id ? saved : row))
                    : [...current, saved].sort((a, b) => a.sequence - b.sequence);
                notes.push(`${existing ? "Updated" : "Added"} ${saved.corNumber}`);
                last = saved;
            }
            catch (err) {
                const message = err instanceof Error ? err.message : "Could not read this file.";
                problems.push(`${file.name}: ${message}`);
            }
        }
        setRows(current);
        if (last)
            selectRow(last);
        if (notes.length)
            setNotice(`${notes.join(". ")}.`);
        if (problems.length)
            setError(problems.join(" "));
        setBusy(false);
        if (fileInputRef.current)
            fileInputRef.current.value = "";
    }
    async function onPdf() {
        setPdfBusy(true);
        setError(null);
        try {
            await downloadCorLogPdf({
                jobNumber: project.job_number ?? "",
                jobName: project.job_name ?? "",
                addressLine1: project.job_address ?? "",
                addressLine2: project.job_address2 ?? "",
                companyName: resolveDisplayCompanyName(settings.company_name.trim() || branding.companyName, 80),
                rows,
            });
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not generate the PDF.");
        }
        finally {
            setPdfBusy(false);
        }
    }
    const showApproval = draft?.sits === "approved";
    const showStop = draft?.sits === "rejected";
    return (_jsxs("section", { className: "stack cor-log-page", children: [_jsx("div", { className: "rfi-list-header", children: _jsxs("div", { className: "cor-log-actions", children: [_jsx("button", { type: "button", className: "btn", onClick: () => void onPdf(), disabled: pdfBusy || loading, children: pdfBusy ? "Generating…" : "COR log PDF" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => void onAdd(), disabled: busy || loading, children: "+ Add COR" })] }) }), _jsx("input", { ref: fileInputRef, type: "file", accept: ".xls,.xlsx,.xlsm,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", multiple: true, hidden: true, onChange: (event) => {
                    if (event.target.files?.length)
                        void importFiles(event.target.files);
                } }), _jsx("div", { className: `cor-log-drop${dragOver ? " is-over" : ""}`, role: "button", tabIndex: 0, onClick: () => fileInputRef.current?.click(), onKeyDown: (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        fileInputRef.current?.click();
                    }
                }, onDragOver: (event) => {
                    event.preventDefault();
                    setDragOver(true);
                }, onDragLeave: () => setDragOver(false), onDrop: (event) => {
                    event.preventDefault();
                    setDragOver(false);
                    void importFiles(event.dataTransfer.files);
                }, children: "Drop a COR Excel file here, or click to choose one. The COR number, subject, description, total cost, and total hours are added to the log." }), notice && _jsx("p", { className: "muted", children: notice }), error && _jsx("div", { className: "banner banner-error", children: error }), loading ? (_jsx("p", { className: "muted", children: "Loading the COR log\u2026" })) : rows.length === 0 ? (_jsx("p", { className: "muted", children: "No change order requests yet." })) : (_jsx("div", { className: "card cor-log-table-wrap", children: _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "COR #" }), _jsx("th", { children: "Subject" }), _jsx("th", { children: "Where it sits" }), _jsx("th", { children: "CO #" }), _jsx("th", { className: "num", children: "Hours" }), _jsx("th", { className: "num", children: "Amount" })] }) }), _jsx("tbody", { children: rows.map((row) => (_jsxs("tr", { className: row.id === selectedId ? "cor-log-row is-selected" : "cor-log-row", tabIndex: 0, "aria-selected": row.id === selectedId, onClick: () => selectRow(row), onKeyDown: (event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                        event.preventDefault();
                                        selectRow(row);
                                    }
                                }, children: [_jsx("td", { children: row.corNumber }), _jsx("td", { className: "cor-log-desc", title: row.description, children: row.description.split("\n")[0] || "—" }), _jsx("td", { children: corLogStatusLabel(row) }), _jsx("td", { children: row.coNumber || "—" }), _jsx("td", { className: "num", children: hoursCell(row.hours) }), _jsx("td", { className: "num", children: moneyCell(row.amountRequested) })] }, row.id))) }), _jsx("tfoot", { children: _jsxs("tr", { className: "cor-log-total", children: [_jsx("td", { colSpan: 4, children: "Total" }), _jsx("td", { className: "num", children: hoursCell(totalOf(rows.map((row) => row.hours))) }), _jsx("td", { className: "num", children: moneyCell(totalOf(rows.map((row) => row.amountRequested))) })] }) })] }) })), selected && draft && (_jsxs("form", { className: "card cor-log-editor", onSubmit: (event) => {
                    event.preventDefault();
                    void onSave();
                }, children: [_jsx("h2", { children: selected.corNumber }), _jsxs("div", { className: "cor-log-form", children: [_jsxs("label", { className: "span-2", children: [_jsx("span", { className: "label", children: "Subject and description" }), _jsx("textarea", { className: "input", rows: 3, value: draft.description, onChange: (event) => setDraft({ ...draft, description: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { className: "label", children: "Area" }), _jsx("input", { className: "input", value: draft.area, onChange: (event) => setDraft({ ...draft, area: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { className: "label", children: "Hours" }), _jsx("input", { className: "input", inputMode: "decimal", value: draft.hours, onChange: (event) => setDraft({ ...draft, hours: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { className: "label", children: "Amount" }), _jsx("input", { className: "input", inputMode: "decimal", value: draft.amountRequested, onChange: (event) => setDraft({ ...draft, amountRequested: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { className: "label", children: "Date sent" }), _jsx("input", { className: "input", type: "date", value: draft.dateSent, onChange: (event) => setDraft({ ...draft, dateSent: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { className: "label", children: "Where it sits" }), _jsx("select", { className: "input", value: draft.sits, onChange: (event) => {
                                            const sits = event.target.value;
                                            setDraft({
                                                ...draft,
                                                sits,
                                                coNumber: sits === "approved" ? draft.coNumber : "",
                                                approvedAmount: sits === "approved" ? draft.approvedAmount : "",
                                                approvalDate: sits === "approved" ? draft.approvalDate : "",
                                            });
                                        }, children: COR_SITS.map((sit) => (_jsx("option", { value: sit.id, children: sit.label }, sit.id))) })] }), showApproval && (_jsxs(_Fragment, { children: [_jsxs("label", { children: [_jsx("span", { className: "label", children: "CO #" }), _jsx("input", { className: "input", value: draft.coNumber, onChange: (event) => setDraft({ ...draft, coNumber: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { className: "label", children: "Approved amount" }), _jsx("input", { className: "input", inputMode: "decimal", value: draft.approvedAmount, onChange: (event) => setDraft({ ...draft, approvedAmount: event.target.value }) })] }), _jsxs("label", { children: [_jsx("span", { className: "label", children: "Approval date" }), _jsx("input", { className: "input", type: "date", value: draft.approvalDate, onChange: (event) => setDraft({ ...draft, approvalDate: event.target.value }) })] })] })), showStop && (_jsxs("label", { className: "cor-log-check span-2", children: [_jsx("input", { type: "checkbox", checked: draft.hideStop, onChange: (event) => setDraft({ ...draft, hideStop: event.target.checked }) }), _jsx("span", { children: "Crew has stopped. Hide this from Field Tools." })] }))] }), showApproval && !draft.coNumber.trim() && (_jsx("p", { className: "muted small", children: "Field Tools shows this after the CO number is filled in." })), selected.dateSent && _jsxs("p", { className: "muted small", children: ["Sent ", formatSubmittalDisplayDate(selected.dateSent)] }), _jsxs("div", { className: "cor-log-editor-actions", children: [_jsx("button", { type: "submit", className: "btn btn-primary", disabled: busy, children: "Save" }), _jsx("button", { type: "button", className: "btn", onClick: () => void onDelete(), disabled: busy, children: "Delete" })] })] }))] }));
}
