import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { openSafetyRecordPdf } from "../lib/safetyRecords";
export function SafetyRecordPdfActions({ path, filename }) {
    const [busy, setBusy] = useState("");
    const [error, setError] = useState(null);
    if (!path)
        return null;
    async function open(download) {
        setBusy(download ? "download" : "view");
        setError(null);
        try {
            await openSafetyRecordPdf(path, filename, download);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not open the PDF.");
        }
        finally {
            setBusy("");
        }
    }
    return (_jsxs("div", { className: "row wrap", style: { gap: 8, alignItems: "center" }, children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: busy !== "", onClick: () => void open(false), children: busy === "view" ? "Opening…" : "View PDF" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: busy !== "", onClick: () => void open(true), children: busy === "download" ? "Downloading…" : "Download PDF" }), error ? _jsx("span", { className: "muted small", children: error }) : null] }));
}
