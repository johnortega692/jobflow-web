import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { formatDateTime } from "../lib/strings";
import { SafetyRecordPdfActions } from "../components/SafetyRecordPdfActions";
import { formatRecordDay, loadSafetyInspections, } from "../lib/safetyRecords";
function attentionItems(items) {
    return items.filter((item) => item.status === "attention");
}
export function SafetyInspectionsPage() {
    const { projectId } = useOutletContext();
    const [records, setRecords] = useState([]);
    const [openId, setOpenId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        void loadSafetyInspections(projectId).then((result) => {
            if (cancelled)
                return;
            setLoading(false);
            setError(result.error);
            setRecords(result.records);
        });
        return () => {
            cancelled = true;
        };
    }, [projectId]);
    return (_jsxs("section", { className: "card stack", children: [_jsx("p", { className: "muted small", children: "Saved and submitted inspections from Field Tools for this job. A submitted inspection can be viewed or downloaded as the PDF that was emailed." }), error && _jsx("div", { className: "banner banner-error", children: error }), loading ? (_jsx("p", { className: "muted small", children: "Loading inspections\u2026" })) : records.length === 0 ? (_jsx("p", { className: "muted", children: "No safety inspections have been saved for this job yet." })) : (_jsx("div", { className: "stack", children: records.map((record) => {
                    const open = openId === record.id;
                    const flagged = attentionItems(record.items);
                    return (_jsxs("article", { className: "job-activity-item", children: [_jsxs("button", { type: "button", style: {
                                    display: "block",
                                    width: "100%",
                                    textAlign: "left",
                                    background: "none",
                                    border: "none",
                                    color: "inherit",
                                    font: "inherit",
                                    padding: 0,
                                    cursor: "pointer",
                                }, onClick: () => setOpenId(open ? null : record.id), children: [_jsx("div", { className: "job-activity-item-main", children: _jsxs("span", { className: "job-activity-action", children: ["Week ending ", formatRecordDay(record.weekEnding)] }) }), _jsxs("div", { className: "job-activity-meta muted small", children: [record.status === "saved" ? "Saved" : "Submitted", " \u00B7 ", record.inspectorName || record.submittedByName, " \u00B7", " ", formatDateTime(record.updatedAt), " \u00B7", " ", record.okCount, " OK \u00B7 ", record.attentionCount, " need attention \u00B7 ", record.naCount, " N/A"] })] }), open && (_jsxs("div", { className: "stack", style: { marginTop: "0.65rem" }, children: [_jsx(SafetyRecordPdfActions, { path: record.pdfPath, filename: record.pdfFilename }), record.accidentAttached && _jsx("p", { className: "muted small", children: "Accident investigation attached." }), flagged.length === 0 ? (_jsx("p", { className: "muted small", children: "Nothing marked as needing attention." })) : (flagged.map((item) => (_jsxs("div", { children: [_jsxs("div", { className: "job-activity-action", children: [item.section, " \u00B7 ", item.name] }), _jsxs("div", { className: "muted small", children: [item.party || "ICBI", item.notes ? ` · ${item.notes}` : ""] })] }, `${item.section}-${item.name}`)))), record.otherConcerns ? _jsx("p", { children: record.otherConcerns }) : null] }))] }, record.id));
                }) }))] }));
}
