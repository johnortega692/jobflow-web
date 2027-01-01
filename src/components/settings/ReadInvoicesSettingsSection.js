import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { deleteCustomInvoiceReader, listCustomInvoiceReaders, saveCustomInvoiceReader } from "../../lib/invoiceReaders/customInvoiceReaders";
import { customReaderId, reservedInvoiceVendor } from "../../lib/invoiceReaders/genericInvoice";
import { readCustomInvoicePreview } from "../../lib/invoiceReaders/readInvoiceAi";
import { invoiceReaderChoices } from "../../lib/invoiceReaders/readInvoice";
import { extractPdfTextPages } from "../../lib/pdfTextExtract";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
function lineCount(invoices) {
    return invoices.reduce((sum, invoice) => sum + invoice.lines.length, 0);
}
export function ReadInvoicesSettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const [readers, setReaders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
    const [name, setName] = useState("");
    const [catalog, setCatalog] = useState(false);
    const [sampleName, setSampleName] = useState("");
    const [preview, setPreview] = useState(null);
    const [previewNote, setPreviewNote] = useState(null);
    const [reading, setReading] = useState(false);
    const [saving, setSaving] = useState(false);
    useEffect(() => {
        onDirtyChange?.(false);
        onBindActions?.({
            save: async () => true,
            discard() { },
            getIsDirty: () => false,
        });
    }, [onBindActions, onDirtyChange]);
    useEffect(() => {
        let cancelled = false;
        listCustomInvoiceReaders()
            .then((rows) => {
            if (!cancelled)
                setReaders(rows);
        })
            .catch((reason) => {
            if (!cancelled)
                setError(reason instanceof Error ? reason.message : "Could not load invoice vendors.");
        })
            .finally(() => {
            if (!cancelled)
                setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, []);
    async function readSample(file) {
        setReading(true);
        setError(null);
        setMessage(null);
        setPreview(null);
        setPreviewNote(null);
        setSampleName(file.name);
        try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const pages = await extractPdfTextPages(bytes.buffer);
            const pdfText = pages.flat().map((row) => row.map((frag) => frag.str).join(" ")).join("\n");
            const vendorName = name.trim();
            const { file: parsed, nameMatches } = await readCustomInvoicePreview(bytes, {
                id: customReaderId(vendorName) || "custom-preview",
                vendorName,
                catalog,
            }, pdfText);
            const invoices = parsed.invoices;
            if (invoices.length === 0 || lineCount(invoices) === 0) {
                setPreviewNote("No priced lines were found on this invoice.");
                return;
            }
            setPreview(invoices);
            if (!nameMatches) {
                setPreviewNote("These lines were read, and the PDF does not show that vendor name. Later invoices are recognized by the name printed on them.");
            }
        }
        catch (reason) {
            setPreviewNote(reason instanceof Error ? reason.message : "Could not read that PDF.");
        }
        finally {
            setReading(false);
        }
    }
    async function addVendor() {
        const vendorName = name.trim();
        if (!preview || lineCount(preview) === 0)
            return;
        if (reservedInvoiceVendor(vendorName)) {
            setError(`${vendorName} already has a reader.`);
            return;
        }
        setSaving(true);
        setError(null);
        setMessage(null);
        try {
            const saved = await saveCustomInvoiceReader(vendorName, catalog);
            setReaders((current) => [saved, ...current.filter((reader) => reader.id !== saved.id)]);
            setName("");
            setCatalog(false);
            setPreview(null);
            setPreviewNote(null);
            setSampleName("");
            setMessage(`${saved.vendorName} is ready in Invoice Check.`);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : "Could not save that vendor.");
        }
        finally {
            setSaving(false);
        }
    }
    async function removeVendor(reader) {
        if (!window.confirm(`Remove ${reader.vendorName} from Invoice Check?`))
            return;
        setError(null);
        setMessage(null);
        try {
            await deleteCustomInvoiceReader(reader.id);
            setReaders((current) => current.filter((item) => item.id !== reader.id));
            setMessage(`${reader.vendorName} was removed.`);
        }
        catch (reason) {
            setError(reason instanceof Error ? reason.message : "Could not remove that vendor.");
        }
    }
    const canSave = Boolean(preview && lineCount(preview) > 0 && name.trim().length >= 2 && !previewNote && !readOnly && !saving);
    return (_jsxs("div", { className: "stack", children: [_jsx("h2", { children: "Read invoices" }), _jsx("p", { className: "muted small", children: "Add a vendor from a sample PDF. Claude reads the invoice, and you check the lines before saving. Later invoices from that vendor are read the same way. Paint vendors compare with the catalog. Others keep stamp, print, and the copy buttons." }), readOnly ? _jsx(SharedSettingsNotice, {}) : null, error ? _jsx("div", { className: "banner banner-error", children: error }) : null, message ? _jsx("div", { className: "banner banner-ok", children: message }) : null, _jsxs("section", { className: "stack", children: [_jsx("h3", { children: "Vendors" }), loading ? _jsx("p", { className: "muted", children: "Loading invoice vendors\u2026" }) : null, _jsxs("table", { className: "material-prices-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Vendor" }), _jsx("th", { children: "Use" }), _jsx("th", {})] }) }), _jsxs("tbody", { children: [invoiceReaderChoices.map((choice) => (_jsxs("tr", { children: [_jsx("td", { children: choice.vendorName }), _jsx("td", { children: choice.catalog ? "Paint" : "Others" }), _jsx("td", { className: "muted small", children: "Built in" })] }, choice.id))), readers.map((reader) => (_jsxs("tr", { children: [_jsx("td", { children: reader.vendorName }), _jsx("td", { children: reader.catalog ? "Paint" : "Others" }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost", disabled: readOnly, onClick: () => void removeVendor(reader), children: "Remove" }) })] }, reader.id)))] })] })] }), _jsxs("section", { className: "stack", children: [_jsx("h3", { children: "Add a vendor" }), _jsxs("label", { children: ["Vendor name", _jsx("input", { value: name, onChange: (event) => {
                                    setName(event.target.value);
                                    setPreview(null);
                                    setPreviewNote(null);
                                }, placeholder: "Vendor name as printed on the invoice", disabled: readOnly || saving })] }), _jsxs("label", { children: ["Use", _jsxs("select", { value: catalog ? "paint" : "others", disabled: readOnly || saving, onChange: (event) => setCatalog(event.target.value === "paint"), children: [_jsx("option", { value: "paint", children: "Paint, compare with the catalog" }), _jsx("option", { value: "others", children: "Others, stamp and print" })] })] }), _jsxs("label", { children: ["Sample PDF", _jsx("input", { type: "file", accept: "application/pdf,.pdf", disabled: readOnly || reading || saving || name.trim().length < 2, onChange: (event) => {
                                    const file = event.target.files?.[0];
                                    event.target.value = "";
                                    if (file)
                                        void readSample(file);
                                } })] }), sampleName ? _jsx("p", { className: "muted small", children: reading ? `Claude is reading ${sampleName}…` : sampleName }) : null, previewNote ? _jsx("p", { className: "muted small", children: previewNote }) : null, preview && lineCount(preview) > 0 ? (_jsxs("table", { className: "material-prices-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Line" }), _jsx("th", { children: "Qty" }), _jsx("th", { children: "Price" })] }) }), _jsx("tbody", { children: preview.flatMap((invoice) => invoice.lines).slice(0, 12).map((line, index) => (_jsxs("tr", { children: [_jsx("td", { children: line.description }), _jsx("td", { children: line.qty }), _jsxs("td", { children: ["$", line.netPrice.toFixed(2)] })] }, `${line.description}-${index}`))) })] })) : null, _jsx("button", { type: "button", className: "btn btn-primary", disabled: !canSave, onClick: () => void addVendor(), children: saving ? "Saving…" : "Add vendor" })] })] }));
}
