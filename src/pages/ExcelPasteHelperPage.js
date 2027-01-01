import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { TradeContractTabs } from "../components/jobinfo/TradeContractTabs";
import { useLetterhead } from "../contexts/LetterheadContext";
import { downloadFilledTemplate, fillExcelTemplateBuffer, filledTemplateFilename, } from "../lib/excelTemplateFill";
import { EXCEL_TEMPLATE_FILES, buildTemplateFieldPreview, matchTemplateConfig, templateDisplayName, } from "../lib/excelPasteHelper";
import { hasTransmittalContractSwitch } from "../lib/jobInfo";
function isExcelFile(file) {
    const name = file.name.toLowerCase();
    return name.endsWith(".xlsx") || name.endsWith(".xlsm") || name.endsWith(".xls");
}
function pickExcelFromDataTransfer(dataTransfer) {
    if (!dataTransfer?.files.length)
        return null;
    return [...dataTransfer.files].find(isExcelFile) ?? null;
}
export function ExcelPasteHelperPage() {
    const { project } = useOutletContext();
    const { branding } = useLetterhead();
    const uploadRef = useRef(null);
    const [templateKey, setTemplateKey] = useState(EXCEL_TEMPLATE_FILES[0]?.file ?? "");
    const [uploadedName, setUploadedName] = useState(null);
    const [uploadedBytes, setUploadedBytes] = useState(null);
    const [filling, setFilling] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const [status, setStatus] = useState(null);
    const [error, setError] = useState(null);
    const [contract, setContract] = useState("paint");
    const showContractSwitch = hasTransmittalContractSwitch(project);
    const extras = useMemo(() => ({
        signaturePrintName: branding.signerName,
        contract: showContractSwitch ? contract : undefined,
    }), [branding.signerName, contract, showContractSwitch]);
    const selectedConfig = useMemo(() => EXCEL_TEMPLATE_FILES.find((t) => t.file === templateKey) ?? EXCEL_TEMPLATE_FILES[0] ?? null, [templateKey]);
    const preview = useMemo(() => (selectedConfig ? buildTemplateFieldPreview(selectedConfig.mappings, project, extras) : []), [selectedConfig, project, extras]);
    const filledCount = preview.filter((f) => f.value.trim()).length;
    async function onUpload(file) {
        if (!file)
            return;
        if (!isExcelFile(file)) {
            setError("Choose an Excel file (.xlsx, .xlsm, or .xls).");
            return;
        }
        setError(null);
        setStatus(null);
        const bytes = await file.arrayBuffer();
        setUploadedBytes(bytes);
        setUploadedName(file.name);
        const matched = matchTemplateConfig(file.name);
        if (matched) {
            setTemplateKey(matched.file);
            setStatus(`Matched "${templateDisplayName(matched.file)}" — ready to fill.`);
        }
        else {
            setStatus("File uploaded — pick the template type below if auto-match failed.");
        }
    }
    function onDragEnter(e) {
        e.preventDefault();
        e.stopPropagation();
        if (!filling)
            setDragOver(true);
    }
    function onDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        if (!filling)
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
        const file = pickExcelFromDataTransfer(e.dataTransfer);
        if (!file) {
            setError("Drop an Excel file (.xlsx, .xlsm, or .xls).");
            return;
        }
        void onUpload(file);
    }
    async function onFillAndDownload() {
        if (!uploadedBytes || !uploadedName || !selectedConfig) {
            setError("Choose a template type and upload the Excel file from your job folder first.");
            return;
        }
        setFilling(true);
        setError(null);
        try {
            const result = await fillExcelTemplateBuffer(uploadedBytes, selectedConfig.mappings, project, extras);
            const filename = filledTemplateFilename(uploadedName, project, selectedConfig.rename_on_fill, extras);
            downloadFilledTemplate(result.bytes, filename);
            const converted = /\.xls$/i.test(uploadedName) && !/\.xlsx$/i.test(uploadedName)
                ? " Filled the old .xls in place so borders and formatting stay."
                : "";
            setStatus(`Downloaded ${filename} — ${result.filledCount} field${result.filledCount === 1 ? "" : "s"} written (merged cells included).${converted} Open in Excel.`);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not fill template");
        }
        finally {
            setFilling(false);
        }
    }
    return (_jsxs("div", { className: "stack excel-paste-page", children: [(error || status) && (_jsx("div", { className: `banner ${error ? "banner-error" : "banner-ok"}`, children: error ?? status })), _jsxs("section", { className: "card stack excel-fill-panel", children: [_jsx("h3", { children: "Fill template" }), _jsxs("ol", { className: "excel-paste-steps muted small", children: [_jsx("li", { children: "Pick the template type (matches desktop Settings \u2192 Templates)." }), _jsx("li", { children: "Upload or drag-and-drop the Excel file from your job folder (.xlsx or older .xls)." }), _jsxs("li", { children: ["Click ", _jsx("strong", { children: "Fill & Download" }), " \u2014 open the downloaded file in Excel."] })] }), _jsxs("label", { children: ["Template type", _jsx("select", { value: templateKey, onChange: (e) => setTemplateKey(e.target.value), children: EXCEL_TEMPLATE_FILES.map((t) => (_jsx("option", { value: t.file, children: templateDisplayName(t.file) }, t.file))) })] }), showContractSwitch && (_jsx(TradeContractTabs, { project: project, value: contract, onChange: setContract, showJobLabel: true })), _jsxs("div", { className: `excel-drop-zone${dragOver ? " excel-drop-zone-dragover" : ""}${uploadedName ? " excel-drop-zone-has-file" : ""}`, onDragEnter: onDragEnter, onDragOver: onDragOver, onDragLeave: onDragLeave, onDrop: onDrop, onClick: () => uploadRef.current?.click(), onKeyDown: (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                uploadRef.current?.click();
                            }
                        }, role: "button", tabIndex: 0, "aria-label": "Upload Excel template", children: [_jsx("input", { ref: uploadRef, type: "file", hidden: true, accept: ".xlsx,.xlsm,.xls", onChange: (e) => void onUpload(e.target.files?.[0] ?? null) }), uploadedName ? (_jsxs(_Fragment, { children: [_jsx("strong", { children: uploadedName }), _jsx("span", { className: "muted small", children: "Drop another file or click to replace" })] })) : (_jsxs(_Fragment, { children: [_jsx("strong", { children: "Drop Excel template here" }), _jsx("span", { className: "muted small", children: "or click to browse (.xlsx, .xlsm, .xls)" })] }))] }), _jsx("div", { className: "row-gap wrap", children: _jsx("button", { type: "button", className: "btn btn-primary", disabled: filling || !uploadedBytes, onClick: () => void onFillAndDownload(), children: filling ? "Filling…" : "Fill & Download" }) }), selectedConfig && (_jsxs("p", { className: "muted small", children: [filledCount, "/", preview.length, " fields have values \u00B7 uses desktop cell mappings", selectedConfig.rename_on_fill?.enabled && " · renames 000 → job # in filename"] }))] }), selectedConfig && (_jsxs("details", { className: "card excel-paste-preview", open: true, children: [_jsxs("summary", { className: "muted small", children: ["Field preview \u2014 ", templateDisplayName(selectedConfig.file)] }), _jsx("p", { className: "muted small excel-paste-template-path", children: selectedConfig.file }), _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table compact excel-paste-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Cell" }), _jsx("th", { children: "Field" }), _jsx("th", { children: "Merged" }), _jsx("th", { children: "Value" })] }) }), _jsx("tbody", { children: preview.map((f) => (_jsxs("tr", { className: !f.value.trim() ? "excel-paste-empty" : undefined, children: [_jsx("td", { children: f.cell }), _jsx("td", { children: f.label }), _jsx("td", { children: f.merged ? "Yes" : "No" }), _jsx("td", { className: "excel-paste-value", children: f.value || "—" })] }, `${f.cell}-${f.key}`))) })] }) })] })), _jsxs("details", { className: "card excel-paste-mappings-help", children: [_jsx("summary", { className: "muted small", children: "How to add or change template mappings" }), _jsxs("div", { className: "stack excel-paste-mappings-body small", children: [_jsx("p", { children: "Mappings tell JobFlow which Job Info field goes in which Excel cell. The web app uses the same mapping list as desktop JobFlow." }), _jsx("p", { children: _jsx("strong", { children: "Desktop JobFlow (edit mappings today)" }) }), _jsxs("ol", { className: "excel-paste-steps", children: [_jsxs("li", { children: ["Open ", _jsx("strong", { children: "Settings \u2192 Templates \u2192 Template Mappings" }), "."] }), _jsxs("li", { children: [_jsx("strong", { children: "+ Add File" }), " \u2014 path relative to the job folder, e.g.", " ", _jsx("code", { children: "03 - Billing\\00 Billing Summary.xlsx" }), "."] }), _jsxs("li", { children: ["For each field: pick a Job Info field, enter the cell or range (e.g. ", _jsx("code", { children: "D3" }), " or", " ", _jsx("code", { children: "D3:G3" }), "), and turn on ", _jsx("strong", { children: "Merged" }), " when the template uses one merged block for that value."] }), _jsxs("li", { children: ["Click ", _jsx("strong", { children: "Save Config" }), " \u2014 writes ", _jsx("code", { children: "excel_template_mappings.json" }), " next to your paths file."] })] }), _jsxs("p", { children: [_jsx("strong", { children: "Web app" }), " \u2014 mappings are bundled from", " ", _jsx("code", { children: "jobflow-web/src/config/excelTemplateMappings.json" }), " (copied from desktop", " ", _jsx("code", { children: "json/excel_template_mappings.json" }), "). After you save in desktop, copy that JSON into the web project and redeploy so new templates appear in the dropdown and auto-match by filename."] }), _jsxs("p", { className: "muted", children: ["Upload auto-match uses the Excel filename (e.g. ", _jsx("code", { children: "00 Billing Summary.xlsx" }), "). If it does not match, pick the template type manually from the list above."] })] })] })] }));
}
