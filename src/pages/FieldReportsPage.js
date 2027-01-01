import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { formatDateTime } from "../lib/strings";
import { SafetyRecordPdfActions } from "../components/SafetyRecordPdfActions";
import { formatRecordDay, loadFieldReports, yesNoLabel, } from "../lib/safetyRecords";
function workerCount(record) {
    return record.manpower.reduce((sum, row) => sum + row.foremen + row.journeymen + row.apprentices + row.laborers, 0);
}
function weatherLine(record) {
    const parts = [
        record.weather.conditions,
        record.weather.temp ? `${record.weather.temp}°F` : "",
        record.weather.wind ? `${record.weather.wind} wind` : "",
        record.weather.precipitation ? `${record.weather.precipitation} precip` : "",
    ].filter(Boolean);
    return parts.join(" · ");
}
export function FieldReportsPage() {
    const { projectId } = useOutletContext();
    const [records, setRecords] = useState([]);
    const [openId, setOpenId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        void loadFieldReports(projectId).then((result) => {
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
    return (_jsxs("section", { className: "card stack", children: [_jsx("p", { className: "muted small", children: "Saved and submitted field reports from Field Tools for this job. A submitted report can be viewed or downloaded as the PDF that was emailed." }), error && _jsx("div", { className: "banner banner-error", children: error }), loading ? (_jsx("p", { className: "muted small", children: "Loading field reports\u2026" })) : records.length === 0 ? (_jsx("p", { className: "muted", children: "No field reports have been saved for this job yet." })) : (_jsx("div", { className: "stack", children: records.map((record) => {
                    const open = openId === record.id;
                    const workers = workerCount(record);
                    const filledCrew = record.manpower.filter((row) => row.foremen + row.journeymen + row.apprentices + row.laborers + row.hours > 0);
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
                                }, onClick: () => setOpenId(open ? null : record.id), children: [_jsx("div", { className: "job-activity-item-main", children: _jsx("span", { className: "job-activity-action", children: formatRecordDay(record.reportDate) }) }), _jsxs("div", { className: "job-activity-meta muted small", children: [record.status === "saved" ? "Saved" : "Submitted", " \u00B7 ", record.reportedBy || record.submittedByName, record.reporterTitle ? `, ${record.reporterTitle}` : "", " \u00B7 ", formatDateTime(record.updatedAt), " \u00B7", " ", workers, " ", workers === 1 ? "worker" : "workers"] }), !open && record.workPerformed ? (_jsx("div", { className: "job-activity-summary", children: record.workPerformed })) : null] }), open && (_jsxs("div", { className: "stack", style: { marginTop: "0.65rem" }, children: [_jsx(SafetyRecordPdfActions, { path: record.pdfPath, filename: record.pdfFilename }), weatherLine(record) ? _jsx("p", { className: "muted small", children: weatherLine(record) }) : null, [record.superintendent && `Superintendent: ${record.superintendent}`, record.contractor && `Contractor: ${record.contractor}`, record.location && `Location: ${record.location}`]
                                        .filter(Boolean)
                                        .map((line) => (_jsx("p", { className: "muted small", children: line }, line))), filledCrew.map((row) => (_jsxs("p", { className: "muted small", children: [row.trade, ": ", row.foremen, " foremen \u00B7 ", row.journeymen, " journeymen \u00B7 ", row.apprentices, " apprentices \u00B7", " ", row.laborers, " laborers \u00B7 ", row.hours, " hours"] }, row.trade))), record.materials ? (_jsxs("div", { children: [_jsx("div", { className: "job-activity-action", children: "Materials" }), _jsx("p", { children: record.materials })] })) : null, record.workPerformed ? (_jsxs("div", { children: [_jsx("div", { className: "job-activity-action", children: "Work performed" }), _jsx("p", { children: record.workPerformed })] })) : null, (record.delays.length > 0 || record.delayNotes) && (_jsxs("div", { children: [_jsx("div", { className: "job-activity-action", children: "Delays" }), _jsx("p", { children: [record.delays.join(", "), record.delayNotes].filter(Boolean).join(" — ") })] })), _jsxs("p", { className: "muted small", children: ["Toolbox talk ", yesNoLabel(record.toolboxTalk), " \u00B7 Incidents ", yesNoLabel(record.incidents), " \u00B7 PPE / housekeeping", " ", yesNoLabel(record.ppeHousekeeping)] }), record.safetyNotes ? _jsx("p", { children: record.safetyNotes }) : null, record.signDate ? (_jsxs("p", { className: "muted small", children: ["Signed ", formatRecordDay(record.signDate)] })) : null] }))] }, record.id));
                }) }))] }));
}
