import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { LastMinReceiptsModal } from "../fieldTools/LastMinReceiptsModal";
import { reloadProject } from "../../lib/fieldTrackerProject";
import { listFieldOrderTotals, listPoDispatchesForJobs, parseLastMinAmount, saveFieldOrderInvoice, saveLastMinAmount, updatePoDispatchTracking, } from "../../lib/fieldToolsPoTracker";
import { formatMaterialDollars } from "../../lib/materialOrderSpend";
import { projectTradeJobIdentities } from "../../lib/jobInfo";
import { supabase } from "../../lib/supabase";
function formatPoDate(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime()))
        return "";
    return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}
function PoTotalField({ poNumber, saved, placed, canEdit, onSave, }) {
    const [amount, setAmount] = useState(saved);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const dirty = amount.trim() !== saved;
    async function save() {
        const value = parseLastMinAmount(amount);
        if (value == null) {
            setError("Enter the order total, like 119.63.");
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const next = await onSave(value);
            setAmount(next);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not save the order total.");
        }
        finally {
            setBusy(false);
        }
    }
    return (_jsxs("div", { className: "read-invoice-po-total", children: [_jsx("span", { children: "Order total" }), canEdit ? (_jsxs(_Fragment, { children: [_jsx("input", { className: "input", inputMode: "decimal", value: amount, placeholder: "0.00", "aria-label": `Order total for ${poNumber}`, disabled: busy, onChange: (event) => {
                            setAmount(event.target.value);
                            setError(null);
                        } }), _jsx("button", { type: "button", className: "btn btn-small", disabled: busy || !dirty, onClick: () => void save(), children: busy ? "Saving…" : "Save" })] })) : (_jsx("strong", { children: saved ? `$${saved}` : "—" })), placed ? _jsxs("span", { className: "read-invoice-po-placed", children: ["Placed ", placed] }) : null, error ? _jsx("span", { className: "read-invoice-po-total-error", children: error }) : null] }));
}
export function InvoiceJobPos({ projectId, onJobChange, catalogNote, children, }) {
    const [jobs, setJobs] = useState([]);
    const [selectedId, setSelectedId] = useState(projectId ?? "");
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const [showAll, setShowAll] = useState(false);
    const [receipt, setReceipt] = useState(null);
    const [tab, setTab] = useState("catalog");
    const [moneyByOrder, setMoneyByOrder] = useState(() => new Map());
    const [openPoId, setOpenPoId] = useState(null);
    const { isAdmin } = useAuth();
    useEffect(() => {
        let cancelled = false;
        void supabase
            .from("projects")
            .select("id, job_number, job_name")
            .order("job_number")
            .then(({ data, error: loadError }) => {
            if (cancelled || loadError || !data)
                return;
            setJobs(data.map((row) => ({
                id: String(row.id),
                jobNumber: String(row.job_number ?? "").trim(),
                jobName: String(row.job_name ?? "").trim(),
            })));
        });
        return () => {
            cancelled = true;
        };
    }, []);
    useEffect(() => {
        if (projectId)
            setSelectedId(projectId);
    }, [projectId]);
    const selected = jobs.find((job) => job.id === selectedId) ?? null;
    const matches = useMemo(() => {
        const needle = query.trim().toLowerCase();
        if (!needle)
            return jobs.slice(0, 8);
        return jobs
            .filter((job) => `${job.jobNumber} ${job.jobName}`.toLowerCase().includes(needle))
            .slice(0, 8);
    }, [jobs, query]);
    useEffect(() => {
        if (!selectedId) {
            setRows([]);
            setMoneyByOrder(new Map());
            setOpenPoId(null);
            setLoading(false);
            setError(null);
            return;
        }
        let cancelled = false;
        setOpenPoId(null);
        setShowAll(false);
        setLoading(true);
        setError(null);
        void (async () => {
            try {
                const project = await reloadProject(selectedId);
                const lookups = project
                    ? projectTradeJobIdentities(project).map((identity) => ({
                        jobNumber: identity.jobNumber,
                        contractLabel: identity.contractLabel,
                    }))
                    : selected
                        ? [{ jobNumber: selected.jobNumber, contractLabel: "Paint" }]
                        : [];
                const next = lookups.length ? await listPoDispatchesForJobs(lookups) : [];
                const jobNumbers = [...new Set([...lookups.map((lookup) => lookup.jobNumber), ...next.map((row) => row.jobNumber)])].filter(Boolean);
                const totals = (await Promise.all(jobNumbers.map((jobNumber) => listFieldOrderTotals(jobNumber).catch(() => [])))).flat();
                if (!cancelled) {
                    setRows(next);
                    setMoneyByOrder(new Map(totals.map((money) => [money.orderId, money])));
                }
            }
            catch (e) {
                if (!cancelled) {
                    setRows([]);
                    setError(e instanceof Error ? e.message : "Could not load POs.");
                }
            }
            finally {
                if (!cancelled)
                    setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [selectedId, selected]);
    const todoRows = rows.filter((row) => !row.receivedField && !row.completed);
    const shown = showAll ? rows : todoRows;
    const poKey = shown.map((row) => row.poNumber).join("|");
    useEffect(() => {
        onJobChange?.(selected?.jobNumber ?? "", poKey ? poKey.split("|") : []);
    }, [onJobChange, poKey, selected?.jobNumber]);
    async function toggle(row, field, next) {
        setBusyId(row.dispatchId);
        setError(null);
        const prev = rows;
        setRows((current) => current.map((item) => (item.dispatchId === row.dispatchId ? { ...item, [field]: next } : item)));
        try {
            await updatePoDispatchTracking(row.dispatchId, { receivedField: field === "receivedField" ? next : undefined, completed: field === "completed" ? next : undefined }, row.source);
        }
        catch (e) {
            setRows(prev);
            setError(e instanceof Error ? e.message : "Could not update that PO.");
        }
        finally {
            setBusyId(null);
        }
    }
    const jobLabel = selected ? [selected.jobNumber, selected.jobName].filter(Boolean).join(" · ") : "";
    return (_jsxs("section", { className: "read-invoice-job", "aria-label": "Job, catalog, and purchase orders", children: [_jsxs("div", { className: "read-invoice-job-search", children: [_jsx("div", { className: "read-invoice-job-bar", children: _jsxs("label", { children: ["Job", _jsx("input", { value: open ? query : jobLabel, placeholder: "Search a job for this invoice", "aria-label": "Job for this invoice", onFocus: () => {
                                        setQuery("");
                                        setOpen(true);
                                    }, onChange: (event) => {
                                        setQuery(event.target.value);
                                        setOpen(true);
                                    }, onBlur: () => {
                                        window.setTimeout(() => setOpen(false), 150);
                                    } })] }) }), open ? (_jsxs("ul", { className: "read-invoice-job-list", children: [matches.map((job) => (_jsx("li", { children: _jsxs("button", { type: "button", onMouseDown: (event) => event.preventDefault(), onClick: () => {
                                        setSelectedId(job.id);
                                        setQuery("");
                                        setOpen(false);
                                        setTab("pos");
                                    }, children: [_jsx("strong", { children: job.jobNumber || "No number" }), _jsx("span", { children: job.jobName })] }) }, job.id))), matches.length === 0 ? _jsx("li", { className: "muted small", children: "No jobs match." }) : null] })) : null] }), _jsxs("div", { className: "read-invoice-tabs", role: "tablist", "aria-label": "Invoice workspace", children: [_jsxs("button", { type: "button", role: "tab", id: "read-invoice-tab-catalog", "aria-controls": "read-invoice-panel-catalog", "aria-selected": tab === "catalog", className: tab === "catalog" ? "is-on" : undefined, onClick: () => setTab("catalog"), children: [_jsx("span", { children: "Pricing & Catalog" }), catalogNote ? _jsx("span", { className: "read-invoice-tabs-count", children: catalogNote }) : null] }), _jsxs("button", { type: "button", role: "tab", id: "read-invoice-tab-pos", "aria-controls": "read-invoice-panel-pos", "aria-selected": tab === "pos", className: tab === "pos" ? "is-on" : undefined, onClick: () => setTab("pos"), children: [_jsx("span", { children: "Job POs" }), selected && shown.length > 0 ? _jsx("span", { className: "read-invoice-tabs-badge", children: shown.length }) : null] })] }), tab === "catalog" ? (_jsx("div", { id: "read-invoice-panel-catalog", role: "tabpanel", "aria-labelledby": "read-invoice-tab-catalog", children: children })) : (_jsxs("div", { className: "read-invoice-tab-body", id: "read-invoice-panel-pos", role: "tabpanel", "aria-labelledby": "read-invoice-tab-pos", children: [selected ? (_jsxs("div", { className: "read-invoice-po-filter", role: "group", "aria-label": "Which POs to show", children: [_jsx("button", { type: "button", className: showAll ? undefined : "is-on", "aria-pressed": !showAll, onClick: () => setShowAll(false), children: "To Do" }), _jsx("button", { type: "button", className: showAll ? "is-on" : undefined, "aria-pressed": showAll, onClick: () => setShowAll(true), children: "Show All" })] })) : null, selected && shown.length > 0 ? _jsx("p", { className: "read-invoice-po-hint muted small", children: "Select a PO to see what was ordered." }) : null, error ? _jsx("p", { className: "material-prices-error", children: error }) : null, !selected ? (_jsx("p", { className: "read-invoice-tab-empty muted small", children: "Search a job above. Received and Completed update that job\u2019s POs." })) : null, loading && selectedId ? _jsx("p", { className: "muted small", children: "Loading POs\u2026" }) : null, !loading && selectedId && shown.length === 0 ? (_jsx("p", { className: "muted small", children: showAll ? "No POs on this job." : "No POs left to do on this job." })) : null, shown.length > 0 ? (_jsx("div", { className: "read-invoice-po-scroll", children: _jsx("ul", { className: "read-invoice-po-list", children: shown.map((row) => {
                                const orderedOn = formatPoDate(row.submittedAt);
                                const money = moneyByOrder.get(row.orderId);
                                const fieldTotal = row.orderType === "field_request" || row.orderType === "pm_order"
                                    ? {
                                        saved: money ? (money.invoice ?? money.placed).toFixed(2) : "",
                                        placed: money && money.invoice != null && money.invoice !== money.placed
                                            ? formatMaterialDollars(money.placed)
                                            : null,
                                    }
                                    : null;
                                const lastMinTotal = row.orderType === "last_min"
                                    ? {
                                        saved: row.lastMinAmount,
                                        placed: row.lastMinPlaced && row.lastMinAmount && row.lastMinPlaced !== row.lastMinAmount
                                            ? `$${row.lastMinPlaced}`
                                            : null,
                                    }
                                    : null;
                                const total = fieldTotal ?? lastMinTotal;
                                const totalText = total?.saved
                                    ? Number.isFinite(Number(total.saved))
                                        ? formatMaterialDollars(Number(total.saved))
                                        : `$${total.saved}`
                                    : "";
                                const expanded = openPoId === row.dispatchId;
                                return (_jsxs("li", { className: expanded ? "is-open" : undefined, children: [_jsxs("button", { type: "button", className: "read-invoice-po-toggle", "aria-expanded": expanded, onClick: () => setOpenPoId(expanded ? null : row.dispatchId), children: [_jsx("span", { className: "read-invoice-po-chevron", "aria-hidden": true }), _jsxs("span", { className: "read-invoice-po-summary", children: [_jsxs("span", { className: "read-invoice-po-title", children: [_jsx("strong", { children: row.poNumber }), row.orderType === "last_min" ? _jsx("span", { className: "read-invoice-po-kind", children: "Last-Min" }) : null] }), _jsx("small", { children: row.vendorLabel || "—" })] }), _jsxs("span", { className: "read-invoice-po-summary-side", children: [orderedOn ? _jsx("span", { className: "read-invoice-po-date", children: orderedOn }) : null, totalText ? _jsx("span", { className: "read-invoice-po-summary-total", children: totalText }) : null] })] }), expanded ? (_jsxs("div", { className: "read-invoice-po-body", children: [_jsx("div", { className: "read-invoice-po-items", children: row.orderedItems.length > 0 ? (row.orderedItems.map((item, index) => _jsx("p", { children: item }, `${row.dispatchId}-${index}`))) : (_jsx("p", { className: "muted", children: row.orderType === "last_min" ? "Last-Min receipt" : "No items listed" })) }), total ? (_jsx(PoTotalField, { poNumber: row.poNumber, saved: total.saved, placed: total.placed, canEdit: isAdmin, onSave: async (amount) => {
                                                        if (row.orderType === "last_min") {
                                                            const next = await saveLastMinAmount(row.orderId, amount);
                                                            setRows((current) => current.map((item) => (item.orderId === row.orderId ? { ...item, lastMinAmount: next } : item)));
                                                            return next;
                                                        }
                                                        const next = await saveFieldOrderInvoice(row.orderId, amount);
                                                        const invoice = Number(next);
                                                        setMoneyByOrder((current) => {
                                                            const copy = new Map(current);
                                                            const prev = copy.get(row.orderId);
                                                            const invoiceAmount = Number.isFinite(invoice) ? invoice : amount;
                                                            copy.set(row.orderId, prev
                                                                ? { ...prev, invoice: invoiceAmount }
                                                                : { orderId: row.orderId, placed: invoiceAmount, invoice: invoiceAmount, unpriced: 0 });
                                                            return copy;
                                                        });
                                                        return next;
                                                    } }, `${row.orderId}-${total.saved}`)) : null, _jsxs("div", { className: "read-invoice-po-actions", children: [_jsxs("label", { className: "read-invoice-po-check", children: [_jsx("input", { type: "checkbox", checked: row.receivedField, disabled: busyId === row.dispatchId, "aria-label": `Received ${row.poNumber}`, onChange: (event) => void toggle(row, "receivedField", event.target.checked) }), "Received"] }), _jsxs("label", { className: "read-invoice-po-check", children: [_jsx("input", { type: "checkbox", checked: row.completed, disabled: busyId === row.dispatchId, "aria-label": `Completed ${row.poNumber}`, onChange: (event) => void toggle(row, "completed", event.target.checked) }), "Completed"] }), row.hasReceipt || row.orderType === "last_min" ? (_jsx("button", { type: "button", className: "btn btn-small", onClick: () => setReceipt({ orderId: row.orderId, poNumber: row.poNumber }), children: "Receipt" })) : null] })] })) : null] }, row.dispatchId));
                            }) }) })) : null] })), receipt ? (_jsx(LastMinReceiptsModal, { orderId: receipt.orderId, poNumber: receipt.poNumber, onClose: () => setReceipt(null), onReceiptCount: (count) => setRows((current) => current.map((row) => (row.orderId === receipt.orderId ? { ...row, hasReceipt: count > 0 } : row))) })) : null] }));
}
