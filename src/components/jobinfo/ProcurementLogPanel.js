import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { buildProcurementLogRowsFromLines } from "../../lib/procurementLog";
import { downloadProcurementLogPdf } from "../../lib/procurementLogPrint";
import { procurementLogFilename } from "../../lib/pdfFilenames";
import { projectHasWallcovering, wcTrackerJobName, wcTrackerJobNumber } from "../../lib/jobInfo";
import { resolveWcTrackerLines } from "../../lib/fieldTrackerProject";
import { trackerLineTrade } from "../../types/fieldTracker";
import { parseProjectTradeData } from "../../types/tradeDocuments";
import { TrackingLink } from "../TrackingLink";
/** Read-only procurement log built from tracker lines, with branded PDF export. */
export function ProcurementLogPanel({ project, projectId }) {
    const { branding } = useLetterhead();
    const [printing, setPrinting] = useState(false);
    const [error, setError] = useState(null);
    const [loadedAt, setLoadedAt] = useState(null);
    const [scrolled, setScrolled] = useState(false);
    const scrollRef = useRef(null);
    const hasWallcovering = projectHasWallcovering(project.jobInfo);
    const jobNumber = wcTrackerJobNumber(project);
    const jobName = wcTrackerJobName(project);
    const trackerLines = useMemo(() => {
        const trade = parseProjectTradeData(project.data);
        return resolveWcTrackerLines(trade);
    }, [project.data]);
    const logRows = useMemo(() => buildProcurementLogRowsFromLines(trackerLines), [trackerLines]);
    const hasPaintOrders = trackerLines.some((line) => trackerLineTrade(line) === "paint");
    const pdfFilename = procurementLogFilename(jobName, jobNumber);
    const lastUpdateLabel = loadedAt
        ? `${loadedAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}, ${loadedAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · ${logRows.length} material${logRows.length === 1 ? "" : "s"}`
        : "—";
    useEffect(() => {
        setLoadedAt(new Date());
    }, [project.data]);
    useEffect(() => {
        const el = scrollRef.current;
        if (!el)
            return;
        const update = () => setScrolled(el.scrollLeft > 0);
        update();
        el.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            el.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, [hasWallcovering, logRows.length]);
    async function onExportPdf() {
        if (!logRows.length) {
            setError("No materials to export. Add a paint special order or a wallcovering line first.");
            return;
        }
        setPrinting(true);
        setError(null);
        try {
            await downloadProcurementLogPdf({
                jobNumber,
                jobName,
                lines: trackerLines,
                branding,
                lastUpdate: loadedAt ?? undefined,
            });
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "PDF export failed.");
        }
        finally {
            setPrinting(false);
        }
    }
    if (!hasWallcovering && !hasPaintOrders) {
        return (_jsxs("p", { className: "banner banner-warn", children: ["Enable ", _jsx("strong", { children: "Wallcovering" }), " in", " ", _jsx(Link, { to: `/projects/${projectId}`, children: "job setup" }), " to use the procurement log."] }));
    }
    return (_jsxs("div", { className: "stack procurement-log-page", children: [error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: "row-between wrap", children: [_jsxs("p", { className: "muted small procurement-log-last-update", children: ["Last Update: ", lastUpdateLabel] }), _jsx("div", { className: "row-gap wrap", children: _jsx("span", { className: "procurement-log-export", title: `Filename: ${pdfFilename}`, children: _jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: printing || !logRows.length, onClick: () => void onExportPdf(), children: printing ? "Exporting…" : "Export PDF" }) }) })] }), !jobNumber && (_jsxs("p", { className: "banner banner-warn", children: ["Add a wallcovering job number in", " ", _jsx(Link, { to: `/projects/${projectId}`, children: "job setup" }), " for the PDF header."] })), _jsx("section", { className: "card procurement-log-meta", children: _jsxs("p", { className: "procurement-log-meta-line", children: [_jsxs("span", { children: [_jsx("strong", { children: "Job Number:" }), " ", jobNumber || "—"] }), _jsxs("span", { children: [_jsx("strong", { children: "Project:" }), " ", jobName || "—"] })] }) }), _jsxs("section", { className: "card procurement-log-table-wrap", children: [_jsx("h2", { className: "procurement-log-table-title", children: "Procurement Log" }), logRows.length === 0 ? (_jsxs("p", { className: "muted procurement-log-empty", children: ["No materials yet. Turn on Track for a paint finish, or add lines in the ", _jsx("strong", { children: "Wallcovering" }), " tab."] })) : (_jsx("div", { ref: scrollRef, className: `procurement-log-scroll${scrolled ? " is-scrolled" : ""}`, children: _jsxs("table", { className: "procurement-log-table", children: [_jsxs("colgroup", { children: [_jsx("col", { className: "plog-col-finish" }), _jsx("col", { className: "plog-col-product" }), _jsx("col", { className: "plog-col-lead" }), _jsx("col", { className: "plog-col-date" }), _jsx("col", { className: "plog-col-date" }), _jsx("col", { className: "plog-col-ship" }), _jsx("col", { className: "plog-col-tracking" }), _jsx("col", { className: "plog-col-notes" })] }), _jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Finish" }), _jsx("th", { children: "Product" }), _jsx("th", { children: "Lead (wks)" }), _jsx("th", { children: "Approved" }), _jsx("th", { children: "Ordered" }), _jsx("th", { children: "Shipped" }), _jsx("th", { children: "Received / Tracking" }), _jsx("th", { children: "Notes" })] }) }), _jsx("tbody", { children: logRows.map((row, i) => (_jsxs("tr", { children: [_jsx("td", { children: row.finish }), _jsx("td", { children: row.product }), _jsx("td", { children: row.leadTime }), _jsx("td", { children: row.approvalReceived }), _jsx("td", { children: row.dateOrdered }), _jsx("td", { children: row.shipDate }), _jsx("td", { className: "plog-tracking-cell", title: row.dateReceivedTracking, children: _jsx(TrackingLink, { value: row.dateReceivedTracking }) }), _jsx("td", { children: row.notes })] }, `${row.finish}-${row.product}-${i}`))) })] }) }))] })] }));
}
