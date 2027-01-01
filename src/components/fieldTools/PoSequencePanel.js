import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { clearPoSequence, getPoSequence, previewPoNumber, setPoSequence, } from "../../lib/poSequence";
export function PoSequencePanel({ jobs }) {
    const [rows, setRows] = useState({});
    const [drafts, setDrafts] = useState({});
    const [loading, setLoading] = useState(true);
    const [busyCode, setBusyCode] = useState(null);
    const [error, setError] = useState(null);
    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const loaded = await Promise.all(jobs.map((job) => getPoSequence(job.code)));
            const nextRows = {};
            const nextDrafts = {};
            for (const row of loaded) {
                nextRows[row.jobCode] = row;
                nextDrafts[row.jobCode] = String(row.nextSeq);
            }
            setRows(nextRows);
            setDrafts(nextDrafts);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not load the PO sequence.");
        }
        finally {
            setLoading(false);
        }
    }, [jobs]);
    useEffect(() => {
        void load();
    }, [load]);
    async function save(code) {
        const parsed = Number.parseInt(drafts[code] ?? "", 10);
        if (!Number.isFinite(parsed) || parsed < 1) {
            setError("Enter a next sequence of 1 or higher.");
            return;
        }
        setBusyCode(code);
        setError(null);
        try {
            await setPoSequence(code, parsed);
            await load();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not save the PO sequence.");
        }
        finally {
            setBusyCode(null);
        }
    }
    async function reset(code) {
        const ok = window.confirm(`Reset ${code} so the next PO is the number after the highest one already issued?`);
        if (!ok)
            return;
        setBusyCode(code);
        setError(null);
        try {
            await clearPoSequence(code);
            await load();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not reset the PO sequence.");
        }
        finally {
            setBusyCode(null);
        }
    }
    if (!jobs.length)
        return null;
    return (_jsxs("section", { className: "card stack po-sequence-panel", children: [_jsxs("div", { children: [_jsx("h3", { children: "PO sequence" }), _jsx("p", { className: "muted small", children: "Same next number Field Tools uses for this job. Saving it does not issue a PO. The next order takes that number." })] }), error && _jsx("div", { className: "banner banner-error", children: error }), loading ? (_jsx("p", { className: "muted small", children: "Loading sequence\u2026" })) : (_jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table po-sequence-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Job" }), _jsx("th", { className: "paint-estimates-num", children: "Highest issued" }), _jsx("th", { className: "paint-estimates-num", children: "Next sequence" }), _jsx("th", { children: "Next PO" }), _jsx("th", {})] }) }), _jsx("tbody", { children: jobs.map((job) => {
                                const row = rows[job.code];
                                const draft = drafts[job.code] ?? "";
                                const parsed = Number.parseInt(draft, 10);
                                const preview = row && Number.isFinite(parsed) && parsed >= 1
                                    ? previewPoNumber(row.jobCode, parsed, row.digits)
                                    : "—";
                                const unchanged = row ? parsed === row.nextSeq : true;
                                const busy = busyCode === job.code;
                                return (_jsxs("tr", { children: [_jsxs("td", { children: [_jsx("div", { className: "po-sequence-job", children: job.code }), _jsx("div", { className: "muted small", children: job.labels.join(" · ") })] }), _jsx("td", { className: "paint-estimates-num", children: row ? row.highestIssued : "—" }), _jsx("td", { className: "paint-estimates-num", children: _jsx("input", { className: "input po-sequence-input", type: "number", min: 1, inputMode: "numeric", value: draft, "aria-label": `Next PO sequence for ${job.code}`, disabled: !row || busy, onChange: (e) => setDrafts((prev) => ({ ...prev, [job.code]: e.target.value })) }) }), _jsx("td", { children: preview }), _jsx("td", { children: _jsxs("div", { className: "po-sequence-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: !row || busy || unchanged, onClick: () => void save(job.code), children: busy ? "Saving…" : "Save" }), row?.hasOverride ? (_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: busy, onClick: () => void reset(job.code), children: "Reset" })) : null] }) })] }, job.code));
                            }) })] }) }))] }));
}
