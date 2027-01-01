import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { patchUserSettings, loadRawUserSettings } from "../../lib/budgetLibrary";
import { commitProjectUpdate } from "../../lib/projectActivity";
import { projectFilenamePart } from "../../lib/pdfFilenames";
import { SAMPLE_LABEL_HEIGHT, SAMPLE_LABEL_LANDSCAPE_HEIGHT, SAMPLE_LABEL_LANDSCAPE_WIDTH, SAMPLE_LABEL_WIDTH, formatSampleLabelSubmittal, sampleLabelInputForPrint, sampleLabelQrForItem, } from "../../lib/sampleLabelContent";
import { downloadSampleLabelsPdf, downloadSampleLabelsZip, uniqueSampleLabelStem } from "../../lib/sampleLabelExport";
import { SAMPLE_LABEL_PRINT_KEY, defaultSampleLabelPrintPrefs, normalizeSampleLabelPrintPrefs, } from "../../lib/sampleLabelPrefs";
import { niimbotPrintSupported, printNiimbotLabels } from "../../lib/niimbotPrint";
import { renderSampleLabel, renderSheetLabel } from "../../lib/sampleLabelRender";
import { downloadSheetLabelsPdf } from "../../lib/sheetLabelExport";
import { DEFAULT_SHEET_LABEL_TEMPLATE, SHEET_LABEL_TEMPLATES, layoutSheetPages, sheetLabelTemplateById } from "../../lib/sheetLabelTemplate";
import { wcContentItems } from "../../lib/wcItemLabels";
import { leadSpecSection, wcDualSpecEnabled, wcItemSpecScope, } from "../../types/tradeDocuments";
const SHOW_FIELDS = [
    { key: "logo", label: "Logo" },
    { key: "project", label: "Project name" },
    { key: "submittal", label: "Submittal # / Rev" },
    { key: "spec", label: "Spec section" },
    { key: "date", label: "Date" },
    { key: "addressPhone", label: "Address & phone" },
    { key: "license", label: "License #" },
];
const QR_MODES = [
    { value: "share", label: "Project share folder" },
    { value: "product", label: "Product page" },
    { value: "website", label: "Company website" },
    { value: "none", label: "None" },
];
const PORTRAIT_PREVIEW_W = SAMPLE_LABEL_WIDTH / 2;
const PORTRAIT_PREVIEW_H = SAMPLE_LABEL_HEIGHT / 2;
const LANDSCAPE_PREVIEW_W = SAMPLE_LABEL_LANDSCAPE_WIDTH / 2;
const LANDSCAPE_PREVIEW_H = SAMPLE_LABEL_LANDSCAPE_HEIGHT / 2;
function labelItems(draft) {
    const content = wcContentItems(draft.items);
    if (!wcDualSpecEnabled(draft))
        return content;
    return [
        ...content.filter((item) => wcItemSpecScope(item) === "primary"),
        ...content.filter((item) => wcItemSpecScope(item) === "secondary"),
    ];
}
function specForItem(draft, item) {
    if (wcDualSpecEnabled(draft) && wcItemSpecScope(item) === "secondary") {
        return (draft.spec_sections?.[1] ?? "").trim();
    }
    return leadSpecSection(draft).trim();
}
function itemTitle(item) {
    return item.label.trim() || "Untitled";
}
function itemDetail(item) {
    return [item.manufacturer, item.product, item.color].map((part) => part.trim()).filter(Boolean).join(" · ");
}
function withShareUrl(project, url) {
    const jobInfo = { ...project.jobInfo, sample_share_url: url };
    const data = project.data && typeof project.data === "object" && !Array.isArray(project.data)
        ? { ...project.data, job_info: jobInfo }
        : project.data;
    return { ...project, jobInfo, data: data };
}
export function PrintSampleLabelsDialog({ userId, project, projectId, setProject, draft, projectName, jobNumber, onClose, }) {
    const { settings: letterhead } = useLetterhead();
    const titleId = useId();
    const items = useMemo(() => labelItems(draft), [draft]);
    const [checked, setChecked] = useState(() => items.map(() => true));
    const [copies, setCopies] = useState(() => items.map(() => 1));
    const [qrMode, setQrMode] = useState("product");
    const [shareUrl, setShareUrl] = useState(project.jobInfo.sample_share_url);
    const [shareStatus, setShareStatus] = useState(null);
    const [prefs, setPrefs] = useState(defaultSampleLabelPrintPrefs);
    const [prefsReady, setPrefsReady] = useState(false);
    const [previewIndex, setPreviewIndex] = useState(0);
    const [previewUrl, setPreviewUrl] = useState("");
    const [sheetUrls, setSheetUrls] = useState([]);
    const [sheetStart, setSheetStart] = useState(1);
    const [sheetPage, setSheetPage] = useState(0);
    const [busy, setBusy] = useState(null);
    const [downloadError, setDownloadError] = useState(null);
    const [printNote, setPrintNote] = useState(null);
    const canPrintNiimbot = niimbotPrintSupported();
    const prefsTouched = useRef(false);
    const prefsSaved = useRef("");
    const projectRef = useRef(project);
    const saveQueue = useRef(Promise.resolve());
    const saveSeq = useRef(0);
    projectRef.current = project;
    const selected = useMemo(() => items
        .map((item, index) => ({ item, index }))
        .filter((row) => checked[row.index]), [items, checked]);
    const sheetMode = prefs.media === "sheet";
    const [templateId, setTemplateId] = useState(DEFAULT_SHEET_LABEL_TEMPLATE.id);
    const sheetTemplate = useMemo(() => sheetLabelTemplateById(templateId), [templateId]);
    const labelCount = selected.reduce((sum, row) => sum + (copies[row.index] ?? 1), 0);
    const selectedCount = selected.length;
    const sheetPages = useMemo(() => layoutSheetPages(sheetTemplate, labelCount, sheetStart), [labelCount, sheetStart, sheetTemplate]);
    const missingProduct = selected.filter((row) => !row.item.product_page_url.trim());
    useEffect(() => {
        setPreviewIndex((index) => {
            if (selected.length === 0)
                return 0;
            return Math.min(index, selected.length - 1);
        });
    }, [selected.length]);
    useEffect(() => {
        function onKey(event) {
            if (event.key === "Escape")
                onClose();
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);
    useEffect(() => {
        if (!userId) {
            setPrefsReady(true);
            return;
        }
        let cancel = false;
        void loadRawUserSettings(userId)
            .then((raw) => {
            if (cancel || prefsTouched.current)
                return;
            const next = normalizeSampleLabelPrintPrefs(raw[SAMPLE_LABEL_PRINT_KEY]);
            prefsSaved.current = JSON.stringify(next);
            setPrefs(next);
            setPrefsReady(true);
        })
            .catch(() => {
            if (!cancel)
                setPrefsReady(true);
        });
        return () => {
            cancel = true;
        };
    }, [userId]);
    useEffect(() => {
        if (!userId || !prefsReady)
            return;
        const json = JSON.stringify(prefs);
        if (json === prefsSaved.current)
            return;
        const timer = window.setTimeout(() => {
            prefsSaved.current = json;
            void patchUserSettings(userId, { [SAMPLE_LABEL_PRINT_KEY]: prefs });
        }, 300);
        return () => window.clearTimeout(timer);
    }, [prefs, prefsReady, userId]);
    const saveShare = useCallback((url) => {
        const seq = ++saveSeq.current;
        saveQueue.current = saveQueue.current.then(async () => {
            if (seq !== saveSeq.current)
                return;
            const current = projectRef.current;
            const trimmed = url.trim();
            if (trimmed === current.jobInfo.sample_share_url.trim())
                return;
            setShareStatus("Saving…");
            const jobInfo = { ...current.jobInfo, sample_share_url: trimmed };
            const err = await commitProjectUpdate({
                projectId,
                mergeData: { job_info: jobInfo },
                activity: { action: "job_info_saved", summary: "Sample share link updated" },
            });
            if (seq !== saveSeq.current)
                return;
            if (err) {
                setShareStatus(err);
                return;
            }
            const next = withShareUrl(current, trimmed);
            projectRef.current = next;
            setProject(next);
            setShareStatus("Saved");
        });
    }, [projectId, setProject]);
    useEffect(() => {
        const timer = window.setTimeout(() => saveShare(shareUrl), 400);
        return () => window.clearTimeout(timer);
    }, [saveShare, shareUrl]);
    function qrFor(item) {
        return sampleLabelQrForItem({
            mode: qrMode,
            productPageUrl: item.product_page_url,
            shareUrl,
            websiteUrl: prefs.companyWebsiteUrl,
        });
    }
    const previewInput = useMemo(() => {
        const row = selected[previewIndex];
        if (!row)
            return null;
        const qr = sampleLabelQrForItem({
            mode: qrMode,
            productPageUrl: row.item.product_page_url,
            shareUrl,
            websiteUrl: prefs.companyWebsiteUrl,
        });
        return sampleLabelInputForPrint({
            letterhead,
            projectName,
            item: row.item,
            submittal: draft,
            spec: specForItem(draft, row.item),
            qrKind: qr.kind,
            qrUrl: qr.url,
            show: prefs,
            orientation: prefs.orientation,
            bandText: prefs.bandText,
        });
    }, [draft, letterhead, prefs, previewIndex, projectName, qrMode, selected, shareUrl]);
    const sheetInputs = useMemo(() => {
        if (!sheetMode)
            return [];
        return selected.flatMap((row) => {
            const qr = sampleLabelQrForItem({
                mode: qrMode,
                productPageUrl: row.item.product_page_url,
                shareUrl,
                websiteUrl: prefs.companyWebsiteUrl,
            });
            const input = sampleLabelInputForPrint({
                letterhead,
                projectName,
                item: row.item,
                submittal: draft,
                spec: specForItem(draft, row.item),
                qrKind: qr.kind,
                qrUrl: qr.url,
                show: prefs,
                orientation: "landscape",
                bandText: prefs.bandText,
                colorLogo: true,
            });
            return Array.from({ length: copies[row.index] ?? 1 }, () => input);
        });
    }, [copies, draft, letterhead, prefs, projectName, qrMode, selected, shareUrl, sheetMode]);
    useEffect(() => {
        setSheetPage((page) => Math.min(page, Math.max(0, sheetPages.length - 1)));
    }, [sheetPages.length]);
    useEffect(() => {
        if (!sheetMode)
            return;
        let cancel = false;
        void Promise.all(sheetInputs.map((input) => renderSheetLabel(input)
            .then((canvas) => canvas.toDataURL("image/png"))
            .catch(() => ""))).then((urls) => {
            if (!cancel)
                setSheetUrls(urls);
        });
        return () => {
            cancel = true;
        };
    }, [sheetInputs, sheetMode]);
    useEffect(() => {
        if (sheetMode || !previewInput) {
            if (!sheetMode)
                setPreviewUrl("");
            return;
        }
        let cancel = false;
        void renderSampleLabel(previewInput)
            .then((canvas) => {
            if (!cancel)
                setPreviewUrl(canvas.toDataURL("image/png"));
        })
            .catch(() => {
            if (!cancel)
                setPreviewUrl("");
        });
        return () => {
            cancel = true;
        };
    }, [previewInput, sheetMode]);
    function setFlag(key, value) {
        prefsTouched.current = true;
        setPrefs((prev) => ({ ...prev, [key]: value }));
    }
    function setOrientation(next) {
        prefsTouched.current = true;
        setPrefs((prev) => ({ ...prev, orientation: next }));
    }
    function setMedia(next) {
        prefsTouched.current = true;
        setPrefs((prev) => ({ ...prev, media: next }));
    }
    function setCopy(index, delta) {
        setCopies((prev) => {
            const next = items.map((_, itemIndex) => prev[itemIndex] ?? 1);
            next[index] = Math.min(99, Math.max(1, (next[index] ?? 1) + delta));
            return next;
        });
    }
    function addProductUrls() {
        const item = items.find((row) => !row.product_page_url.trim());
        const index = item ? draft.items.indexOf(item) : -1;
        onClose();
        if (index < 0)
            return;
        window.setTimeout(() => {
            const row = document.querySelector(`.wc-item-block[data-index="${index}"]`);
            if (!row)
                return;
            row.scrollIntoView({ block: "center", behavior: "smooth" });
            const toggle = row.querySelector(".wc-product-url-toggle");
            if (toggle?.getAttribute("aria-expanded") === "false")
                toggle.click();
            window.setTimeout(() => {
                row.querySelector('input[type="url"]')?.focus();
            }, 0);
        }, 0);
    }
    function filesForDownload() {
        const used = new Set();
        return selected.map((row) => {
            const qr = qrFor(row.item);
            return {
                input: sampleLabelInputForPrint({
                    letterhead,
                    projectName,
                    item: row.item,
                    submittal: draft,
                    spec: specForItem(draft, row.item),
                    qrKind: qr.kind,
                    qrUrl: qr.url,
                    show: prefs,
                    orientation: prefs.orientation,
                    bandText: prefs.bandText,
                }),
                copies: copies[row.index] ?? 1,
                stem: uniqueSampleLabelStem(itemTitle(row.item), row.index, used),
            };
        });
    }
    async function onPrintNiimbot() {
        if (!selected.length || busy)
            return;
        setBusy("print");
        setDownloadError(null);
        setPrintNote(null);
        try {
            await printNiimbotLabels(filesForDownload().map((file) => ({ input: file.input, copies: file.copies })), setPrintNote);
        }
        catch (error) {
            setPrintNote(null);
            setDownloadError(error instanceof Error ? error.message : "Could not print on the NIIMBOT.");
        }
        finally {
            setBusy(null);
        }
    }
    async function onDownloadPdf() {
        if (!selected.length || busy)
            return;
        setBusy("pdf");
        setDownloadError(null);
        try {
            const name = `${projectFilenamePart(projectName, jobNumber, "Project")}_Sample_Labels.pdf`;
            await downloadSampleLabelsPdf(filesForDownload(), name);
        }
        catch (error) {
            setDownloadError(error instanceof Error ? error.message : "Could not build the PDF.");
        }
        finally {
            setBusy(null);
        }
    }
    async function onDownloadSheet(outlines) {
        if (!sheetInputs.length || busy)
            return;
        setBusy(outlines ? "test" : "pdf");
        setDownloadError(null);
        try {
            const suffix = outlines ? "Sample_Label_Test" : "Sample_Labels";
            const name = `${projectFilenamePart(projectName, jobNumber, "Project")}_${suffix}.pdf`;
            await downloadSheetLabelsPdf({ inputs: sheetInputs, template: sheetTemplate, startAt: sheetStart, outlines }, name);
        }
        catch (error) {
            setDownloadError(error instanceof Error ? error.message : "Could not build the sheet PDF.");
        }
        finally {
            setBusy(null);
        }
    }
    async function onDownloadZip() {
        if (!selected.length || busy)
            return;
        setBusy("zip");
        setDownloadError(null);
        try {
            const name = `${projectFilenamePart(projectName, jobNumber, "Project")}_Sample_Labels.zip`;
            await downloadSampleLabelsZip(filesForDownload(), name);
        }
        catch (error) {
            setDownloadError(error instanceof Error ? error.message : "Could not build the PNG zip.");
        }
        finally {
            setBusy(null);
        }
    }
    const previewRow = selected[previewIndex] ?? null;
    const pageSlots = sheetPages[sheetPage] ?? [];
    const spotsLeft = pageSlots.filter((slot) => slot.kind === "empty").length;
    const previewW = prefs.orientation === "landscape" ? LANDSCAPE_PREVIEW_W : PORTRAIT_PREVIEW_W;
    const previewH = prefs.orientation === "landscape" ? LANDSCAPE_PREVIEW_H : PORTRAIT_PREVIEW_H;
    const shareProblem = Boolean(shareStatus && shareStatus !== "Saving…" && shareStatus !== "Saved");
    const submittalLine = formatSampleLabelSubmittal(draft.submittal_number, draft.revision_number);
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card wc-print-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, onClick: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "wc-print-head", children: [_jsxs("div", { children: [_jsx("h3", { id: titleId, children: "Print sample labels" }), _jsxs("p", { className: "wc-print-sub", children: ["Submittal ", submittalLine] })] }), _jsxs("div", { className: "wc-print-head-tools", children: [_jsxs("div", { className: "wc-print-segment", role: "radiogroup", "aria-label": "Print on", children: [_jsx("button", { type: "button", role: "radio", "aria-checked": !sheetMode, className: sheetMode ? "" : "is-on", onClick: () => setMedia("niimbot"), children: "NIIMBOT B1 \u00B7 50 x 80" }), _jsx("button", { type: "button", role: "radio", "aria-checked": sheetMode, className: sheetMode ? "is-on" : "", onClick: () => setMedia("sheet"), children: "Sheet labels \u00B7 2\" x 4\"" })] }), _jsx("button", { type: "button", className: "wc-print-close", "aria-label": "Close", onClick: onClose, children: "\u00D7" })] })] }), _jsxs("div", { className: "wc-print-body", children: [_jsxs("div", { className: "wc-print-controls", children: [_jsxs("div", { className: "wc-print-items", children: [_jsxs("div", { className: "wc-print-kicker-row", children: [_jsxs("p", { className: "wc-print-kicker", children: ["Items \u00B7 ", selectedCount, " selected"] }), _jsx("button", { type: "button", className: "wc-print-select-all", disabled: items.length === 0, onClick: () => setChecked(items.map(() => true)), children: "Select all" })] }), items.length === 0 ? (_jsx("p", { className: "muted small", children: "No wallcovering items to print." })) : (_jsx("ul", { className: `wc-print-item-list${items.length > 8 ? " is-scroll" : ""}`, children: items.map((item, index) => {
                                                const missing = qrMode === "product" && !item.product_page_url.trim();
                                                const detail = itemDetail(item);
                                                const count = copies[index] ?? 1;
                                                return (_jsxs("li", { className: `wc-print-item${checked[index] ? " is-on" : ""}`, children: [_jsxs("label", { className: "wc-print-item-main", children: [_jsx("input", { type: "checkbox", checked: Boolean(checked[index]), onChange: (event) => setChecked((prev) => {
                                                                        const next = [...prev];
                                                                        next[index] = event.target.checked;
                                                                        return next;
                                                                    }) }), _jsx("span", { className: "wc-print-code", children: itemTitle(item) }), _jsx("span", { className: "wc-print-item-detail", children: detail })] }), missing ? (_jsx("span", { className: "wc-print-url-warn", title: "No product page URL", role: "img", "aria-label": "No product page URL", children: "\u26A0" })) : null, _jsxs("div", { className: "wc-print-stepper", children: [_jsx("button", { type: "button", "aria-label": `Fewer copies of ${itemTitle(item)}`, disabled: count <= 1, onClick: () => setCopy(index, -1), children: "\u2212" }), _jsx("span", { children: count }), _jsx("button", { type: "button", "aria-label": `More copies of ${itemTitle(item)}`, disabled: count >= 99, onClick: () => setCopy(index, 1), children: "+" })] })] }, index));
                                            }) }))] }), _jsxs("div", { className: "wc-print-split", children: [_jsxs("div", { className: "wc-print-qr", children: [_jsx("p", { className: "wc-print-kicker", children: "QR code links to" }), _jsx("select", { "aria-label": "QR code links to", value: qrMode, onChange: (event) => setQrMode(event.target.value), children: QR_MODES.map((mode) => (_jsx("option", { value: mode.value, children: mode.label }, mode.value))) }), qrMode === "share" && (_jsxs("div", { className: "wc-print-option-extra", children: [_jsx("input", { type: "url", value: shareUrl, placeholder: "Paste the share folder link (saved to this project)", "aria-label": "Project share folder link", onChange: (event) => {
                                                                setShareStatus(null);
                                                                setShareUrl(event.target.value);
                                                            }, onBlur: () => saveShare(shareUrl) }), shareStatus && _jsx("p", { className: shareProblem ? "wc-print-warn" : "muted small", children: shareStatus })] })), qrMode === "product" && missingProduct.length > 0 && (_jsxs("p", { className: "wc-print-warn", children: [missingProduct.length === 1
                                                            ? "1 item has no product page URL and will print without a QR."
                                                            : `${missingProduct.length} items have no product page URL and will print without a QR.`, " ", _jsx("button", { type: "button", className: "wc-print-add-urls", onClick: addProductUrls, children: "Add URLs" })] })), qrMode === "website" && (_jsxs("div", { className: "wc-print-option-extra", children: [_jsx("input", { type: "url", value: prefs.companyWebsiteUrl, placeholder: "https://", "aria-label": "Company website URL", onChange: (event) => {
                                                                prefsTouched.current = true;
                                                                setPrefs((prev) => ({ ...prev, companyWebsiteUrl: event.target.value }));
                                                            } }), !prefs.companyWebsiteUrl.trim() && (_jsx("p", { className: "wc-print-warn", children: "Enter a website URL to print a QR code." }))] }))] }), _jsxs("div", { className: "wc-print-heading", children: [_jsx("p", { className: "wc-print-kicker", children: "Heading" }), _jsx("input", { type: "text", value: prefs.bandText, "aria-label": "Heading", placeholder: "Wallcovering Sample", onChange: (event) => {
                                                        prefsTouched.current = true;
                                                        setPrefs((prev) => ({ ...prev, bandText: event.target.value }));
                                                    } })] })] }), _jsxs("div", { className: "wc-print-show", children: [_jsx("p", { className: "wc-print-kicker", children: "Show on label" }), _jsx("div", { className: "wc-print-toggles", children: SHOW_FIELDS.map((field) => (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: prefs[field.key], onChange: (event) => setFlag(field.key, event.target.checked) }), field.label] }, field.key))) })] }), sheetMode ? (SHEET_LABEL_TEMPLATES.length > 1 ? (_jsxs("label", { className: "wc-print-template", children: [_jsx("span", { className: "wc-print-kicker", children: "Template" }), _jsx("select", { "aria-label": "Template", value: sheetTemplate.id, onChange: (event) => setTemplateId(event.target.value), children: SHEET_LABEL_TEMPLATES.map((template) => (_jsx("option", { value: template.id, children: template.name }, template.id))) })] })) : (_jsxs("p", { className: "wc-print-template-line", children: ["Template: ", sheetTemplate.name, " \u00B7 ", sheetTemplate.columns * sheetTemplate.rows, " per Letter sheet"] }))) : (_jsxs("div", { className: "wc-print-orient", children: [_jsx("p", { className: "wc-print-kicker", children: "Orientation" }), _jsxs("div", { className: "wc-print-pills", role: "radiogroup", "aria-label": "Orientation", children: [_jsxs("button", { type: "button", role: "radio", "aria-checked": prefs.orientation === "portrait", className: prefs.orientation === "portrait" ? "is-on" : "", onClick: () => setOrientation("portrait"), children: [_jsx("span", { className: "wc-print-shape wc-print-shape-portrait", "aria-hidden": "true" }), "Portrait 50 x 80"] }), _jsxs("button", { type: "button", role: "radio", "aria-checked": prefs.orientation === "landscape", className: prefs.orientation === "landscape" ? "is-on" : "", onClick: () => setOrientation("landscape"), children: [_jsx("span", { className: "wc-print-shape wc-print-shape-landscape", "aria-hidden": "true" }), "Landscape 80 x 50"] })] })] }))] }), _jsx("aside", { className: "wc-print-preview", children: sheetMode ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "wc-print-preview-head", children: [_jsxs("p", { className: "wc-print-kicker", children: ["Sheet ", sheetPage + 1, " of ", sheetPages.length] }), sheetPages.length > 1 && (_jsxs("div", { className: "wc-print-nav", children: [_jsx("button", { type: "button", disabled: sheetPage <= 0, onClick: () => setSheetPage((page) => Math.max(0, page - 1)), children: "< Prev" }), _jsx("button", { type: "button", disabled: sheetPage >= sheetPages.length - 1, onClick: () => setSheetPage((page) => Math.min(sheetPages.length - 1, page + 1)), children: "Next >" })] }))] }), sheetPage === 0 && _jsx("p", { className: "wc-print-hint", children: "Click a spot to start there" }), _jsx("div", { className: "wc-sheet-page", "aria-label": "Sheet preview", children: (sheetPages[sheetPage] ?? []).map((slot) => {
                                            const url = slot.kind === "label" && slot.labelIndex !== undefined ? sheetUrls[slot.labelIndex] : "";
                                            const clickable = sheetPage === 0 && slot.kind !== "label";
                                            return (_jsx("button", { type: "button", className: `wc-sheet-cell${slot.kind === "used" ? " is-used" : ""}${clickable ? " is-spot" : ""}`, "aria-label": clickable
                                                    ? `Start at spot ${slot.index + 1}`
                                                    : slot.kind === "used"
                                                        ? `Used spot ${slot.index + 1}`
                                                        : slot.kind === "label"
                                                            ? `Label spot ${slot.index + 1}`
                                                            : `Empty spot ${slot.index + 1}`, style: {
                                                    left: `${(slot.xIn / sheetTemplate.pageWidthIn) * 100}%`,
                                                    top: `${(slot.yIn / sheetTemplate.pageHeightIn) * 100}%`,
                                                    width: `${(sheetTemplate.labelWidthIn / sheetTemplate.pageWidthIn) * 100}%`,
                                                    height: `${(sheetTemplate.labelHeightIn / sheetTemplate.pageHeightIn) * 100}%`,
                                                }, onClick: () => {
                                                    if (clickable)
                                                        setSheetStart(slot.index + 1);
                                                }, children: url ? (_jsx("img", { src: url, alt: "" })) : slot.kind === "used" ? (_jsx("span", { children: "Used" })) : slot.kind === "label" ? (_jsx("span", { children: "\u2026" })) : null }, slot.index));
                                        }) }), _jsxs("p", { className: "wc-print-sheet-caption", children: ["Starts at spot ", sheetStart, " \u00B7 ", labelCount, " ", labelCount === 1 ? "label" : "labels", " \u00B7 ", spotsLeft, " ", spotsLeft === 1 ? "spot" : "spots", " left on sheet"] })] })) : (_jsxs(_Fragment, { children: [_jsxs("p", { className: "wc-print-kicker", children: ["Preview", previewRow ? ` · ${itemTitle(previewRow.item)} of ${selected.length}` : ""] }), previewRow && previewUrl ? (_jsx("img", { src: previewUrl, width: previewW, height: previewH, alt: `Sample label preview for ${itemTitle(previewRow.item)}` })) : (_jsx("div", { className: "wc-print-preview-empty", style: { width: previewW, height: previewH }, children: previewRow ? "Rendering…" : "Select an item to preview." })), _jsxs("div", { className: "wc-print-nav", children: [_jsx("button", { type: "button", disabled: !previewRow || previewIndex <= 0, onClick: () => setPreviewIndex((index) => Math.max(0, index - 1)), children: "< Prev" }), _jsx("button", { type: "button", disabled: !previewRow || previewIndex >= selected.length - 1, onClick: () => setPreviewIndex((index) => Math.min(selected.length - 1, index + 1)), children: "Next >" })] })] })) })] }), downloadError && _jsx("p", { className: "wc-print-warn", children: downloadError }), _jsxs("div", { className: "wc-print-footer", children: [_jsx("p", { className: "muted small", children: sheetMode
                                ? "Print at 100% / Actual size. Turn off Fit to page."
                                : printNote
                                    ? printNote
                                    : canPrintNiimbot
                                        ? "Prints on a nearby B1. Chrome or Edge."
                                        : "This browser can't reach the printer. Download the PDF and open it in the NIIMBOT app." }), _jsxs("div", { className: "wc-print-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" }), sheetMode ? (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: selected.length === 0 || busy !== null, onClick: () => void onDownloadSheet(true), children: busy === "test" ? "Preparing test…" : "Print test on plain paper" }), _jsx("button", { type: "button", className: "btn btn-primary", disabled: selected.length === 0 || busy !== null, onClick: () => void onDownloadSheet(false), children: busy === "pdf" ? "Preparing PDF…" : "Download PDF" })] })) : (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: selected.length === 0 || busy !== null, onClick: () => void onDownloadZip(), children: busy === "zip" ? "Preparing PNGs…" : "Download PNGs (.zip)" }), canPrintNiimbot ? (_jsx("button", { type: "button", className: "btn btn-primary", disabled: selected.length === 0 || busy !== null, onClick: () => void onPrintNiimbot(), children: busy === "print" ? "Printing…" : "Print on NIIMBOT" })) : null, _jsx("button", { type: "button", className: canPrintNiimbot ? "btn btn-secondary" : "btn btn-primary", disabled: selected.length === 0 || busy !== null, onClick: () => void onDownloadPdf(), children: busy === "pdf" ? "Preparing PDF…" : "Download PDF (one label per page)" })] }))] })] })] }) }));
}
