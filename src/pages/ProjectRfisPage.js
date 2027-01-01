import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useOutletContext } from "react-router-dom";
import { ContractListFilter } from "../components/jobinfo/ContractListFilter";
import { RfiStatusBadge } from "../components/rfi/RfiStatusBadge";
import { useLetterhead } from "../contexts/LetterheadContext";
import { formatDateDisplay, parseFlexibleDate } from "../lib/dateInputUtils";
import { hasTransmittalContractSwitch, projectPrintInfoForContract, TRANSMITTAL_CONTRACT_LABELS, } from "../lib/jobInfo";
import { logProjectActivityEvent } from "../lib/projectActivity";
import { downloadRfiPdf } from "../lib/rfiPdf";
import { supabase } from "../lib/supabase";
import { RFI_STATUS_CLOSED, RFI_STATUS_OPEN, isRfiClosed, normalizeRfiStatus, rfiStatusCounts } from "../lib/rfiStatus";
import { normalizeRfiFormData, rfiContractFromData } from "../types/database";
function displayRfiNumber(raw) {
    const n = parseInt(raw ?? "", 10);
    return Number.isFinite(n) ? String(n).padStart(3, "0") : raw?.trim() || "—";
}
function startOfLocalDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function calendarDaysBetween(from, to) {
    const ms = startOfLocalDay(to).getTime() - startOfLocalDay(from).getTime();
    return Math.round(ms / 86_400_000);
}
function dueParts(dueDate) {
    const due = parseFlexibleDate(dueDate);
    if (!due)
        return null;
    const days = calendarDaysBetween(new Date(), due);
    if (days < 0) {
        const overdue = Math.abs(days);
        return {
            date: formatDateDisplay(due),
            hint: `${overdue} day${overdue === 1 ? "" : "s"} overdue`,
            tone: "overdue",
        };
    }
    if (days === 0)
        return { date: formatDateDisplay(due), hint: "due today", tone: "soon" };
    return {
        date: formatDateDisplay(due),
        hint: `in ${days} day${days === 1 ? "" : "s"}`,
        tone: days <= 3 ? "soon" : "neutral",
    };
}
function formatUpdated(value) {
    if (!value)
        return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return "—";
    const time = date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    const days = calendarDaysBetween(date, new Date());
    if (days === 0)
        return `Today, ${time}`;
    if (days === 1)
        return `Yesterday, ${time}`;
    return `${formatDateDisplay(date)}, ${time}`;
}
function nextRfiNumber(numbers) {
    const max = numbers.reduce((m, num) => {
        const n = parseInt(num, 10);
        return Number.isFinite(n) && n > m ? n : m;
    }, 0);
    return String(max + 1).padStart(3, "0");
}
export function ProjectRfisPage() {
    const { project, projectId } = useOutletContext();
    const { branding } = useLetterhead();
    const navigate = useNavigate();
    const [rfis, setRfis] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [statusBusyId, setStatusBusyId] = useState(null);
    const [contractFilter, setContractFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("open");
    const [menuId, setMenuId] = useState(null);
    const [pdfBusyId, setPdfBusyId] = useState(null);
    const showContractColumn = hasTransmittalContractSwitch(project);
    const filteredRfis = useMemo(() => {
        if (contractFilter === "all")
            return rfis;
        return rfis.filter((rfi) => rfiContractFromData(rfi.data) === contractFilter);
    }, [contractFilter, rfis]);
    const statusSummary = rfiStatusCounts(filteredRfis);
    const visibleRfis = useMemo(() => {
        if (statusFilter === "all")
            return filteredRfis;
        return filteredRfis.filter((rfi) => statusFilter === "closed" ? isRfiClosed(rfi.status) : !isRfiClosed(rfi.status));
    }, [filteredRfis, statusFilter]);
    useEffect(() => {
        setContractFilter("all");
        setStatusFilter("open");
        setMenuId(null);
    }, [projectId]);
    useEffect(() => {
        if (!menuId)
            return;
        function onPointer(event) {
            const target = event.target;
            if (!(target instanceof Element))
                return;
            if (target.closest("[data-rfi-menu]"))
                return;
            setMenuId(null);
        }
        function onKey(event) {
            if (event.key === "Escape")
                setMenuId(null);
        }
        document.addEventListener("mousedown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [menuId]);
    async function load() {
        setLoading(true);
        const { data, error: err } = await supabase
            .from("rfis")
            .select("*")
            .eq("project_id", projectId)
            .order("updated_at", { ascending: false });
        setLoading(false);
        if (err)
            setError(err.message);
        else
            setRfis(data ?? []);
    }
    useEffect(() => {
        void load();
    }, [projectId]);
    async function createRfi() {
        const nextNum = nextRfiNumber(rfis.map((r) => r.rfi_number ?? ""));
        const { data: userData } = await supabase.auth.getUser();
        const { data, error: err } = await supabase
            .from("rfis")
            .insert({
            project_id: projectId,
            rfi_number: nextNum,
            subject: "New RFI",
            status: RFI_STATUS_OPEN,
            created_by: userData.user?.id ?? null,
        })
            .select()
            .single();
        if (err) {
            setError(err.message);
            return;
        }
        await logProjectActivityEvent({
            projectId,
            action: "rfi_created",
            summary: `RFI #${nextNum} created`,
        });
        navigate(`/projects/${projectId}/rfis/${data.id}`);
    }
    async function onDelete(rfi) {
        if (!window.confirm(`Delete RFI #${rfi.rfi_number} — "${rfi.subject}"? This cannot be undone.`)) {
            return;
        }
        setDeletingId(rfi.id);
        setError(null);
        const { error: err } = await supabase.from("rfis").delete().eq("id", rfi.id);
        setDeletingId(null);
        if (err) {
            setError(err.message);
            return;
        }
        await logProjectActivityEvent({
            projectId,
            action: "rfi_deleted",
            summary: `RFI #${rfi.rfi_number} — "${rfi.subject}" deleted`,
        });
        setRfis((prev) => prev.filter((r) => r.id !== rfi.id));
    }
    async function setRfiStatus(rfi, status) {
        if (normalizeRfiStatus(rfi.status) === status)
            return;
        setStatusBusyId(rfi.id);
        setError(null);
        const { error: err } = await supabase.from("rfis").update({ status }).eq("id", rfi.id);
        setStatusBusyId(null);
        if (err) {
            setError(err.message);
            return;
        }
        await logProjectActivityEvent({
            projectId,
            action: "rfi_status_updated",
            summary: `RFI #${rfi.rfi_number} marked ${status}`,
        });
        setRfis((prev) => prev.map((r) => (r.id === rfi.id ? { ...r, status } : r)));
    }
    async function onDownloadPdf(rfi) {
        const form = normalizeRfiFormData(rfi.data);
        const subject = rfi.subject?.trim() ?? "";
        if (!subject) {
            setError("Enter a subject before downloading the PDF.");
            return;
        }
        if (!form.question.trim()) {
            const ok = window.confirm("Question is empty — generate PDF anyway?");
            if (!ok)
                return;
        }
        setPdfBusyId(rfi.id);
        setError(null);
        try {
            const printProject = projectPrintInfoForContract(project, form.contract);
            await downloadRfiPdf({
                project: {
                    job_number: printProject.job_number,
                    job_name: printProject.job_name,
                    job_address: printProject.job_address,
                    job_address2: printProject.job_address_line2,
                    contractor: project.contractor ?? "",
                    architect: project.architect ?? "",
                    owner: project.owner ?? "",
                },
                rfi_number: rfi.rfi_number ?? "",
                subject,
                form,
                branding,
            });
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "PDF download failed");
        }
        finally {
            setPdfBusyId(null);
        }
    }
    return (_jsxs("section", { className: "stack project-rfis-page", children: [_jsxs("div", { className: "rfi-list-header", children: [_jsx("h1", { children: "RFIs" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => void createRfi(), children: "+ New RFI" })] }), _jsxs("div", { className: "rfi-status-switch", role: "group", "aria-label": "Filter RFIs", children: [_jsxs("button", { type: "button", className: statusFilter === "open" ? "is-on" : undefined, "aria-pressed": statusFilter === "open", onClick: () => setStatusFilter("open"), children: ["Open ", statusSummary.open] }), _jsxs("button", { type: "button", className: statusFilter === "closed" ? "is-on" : undefined, "aria-pressed": statusFilter === "closed", onClick: () => setStatusFilter("closed"), children: ["Closed ", statusSummary.closed] }), _jsxs("button", { type: "button", className: statusFilter === "all" ? "is-on" : undefined, "aria-pressed": statusFilter === "all", onClick: () => setStatusFilter("all"), children: ["All ", statusSummary.total] })] }), _jsx(ContractListFilter, { project: project, value: contractFilter, onChange: setContractFilter }), error && _jsx("div", { className: "banner banner-error", children: error }), loading ? (_jsx("p", { className: "muted", children: "Loading RFIs\u2026" })) : rfis.length === 0 ? (_jsx("p", { className: "muted", children: "No RFIs yet." })) : visibleRfis.length === 0 ? (_jsx("p", { className: "muted", children: statusFilter === "open"
                    ? "No open RFIs."
                    : statusFilter === "closed"
                        ? "No closed RFIs."
                        : `No RFIs for ${contractFilter === "all" ? "this job" : TRANSMITTAL_CONTRACT_LABELS[contractFilter]}.` })) : (_jsx("div", { className: "card rfi-list-card", children: _jsxs("table", { className: "data-table rfi-list-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "#" }), showContractColumn && _jsx("th", { children: "Contract" }), _jsx("th", { children: "Subject" }), _jsx("th", { children: "Ball in court" }), _jsx("th", { children: "Due" }), _jsx("th", { children: "Status" }), _jsx("th", { children: "Updated" }), _jsx("th", {})] }) }), _jsx("tbody", { children: visibleRfis.map((r) => {
                                const form = normalizeRfiFormData(r.data);
                                const due = dueParts(form.due_date);
                                const ball = form.to_name.trim();
                                const open = normalizeRfiStatus(r.status) === RFI_STATUS_OPEN;
                                return (_jsxs("tr", { children: [_jsx("td", { className: "rfi-list-num", children: displayRfiNumber(r.rfi_number) }), showContractColumn && (_jsx("td", { className: "muted small", children: TRANSMITTAL_CONTRACT_LABELS[rfiContractFromData(r.data)] })), _jsx("td", { children: _jsx(Link, { className: "rfi-subject-link", to: `/projects/${projectId}/rfis/${r.id}`, children: r.subject?.trim() || "Untitled RFI" }) }), _jsx("td", { className: ball ? undefined : "rfi-placeholder", children: ball || "[ball in court]" }), _jsx("td", { children: due ? (_jsxs("span", { className: "rfi-due", children: [_jsx("span", { children: due.date }), _jsx("span", { className: `rfi-due-hint is-${due.tone}`, children: due.hint })] })) : (_jsx("span", { className: "rfi-placeholder", children: "[due date]" })) }), _jsx("td", { children: _jsx(RfiStatusBadge, { status: r.status }) }), _jsx("td", { className: "muted", children: formatUpdated(r.updated_at) }), _jsx("td", { children: _jsxs("div", { className: "rfi-row-actions", children: [open ? (_jsx("button", { type: "button", className: "btn btn-secondary rfi-close-btn", disabled: statusBusyId === r.id, onClick: () => void setRfiStatus(r, RFI_STATUS_CLOSED), children: "Close" })) : (_jsx("button", { type: "button", className: "btn btn-secondary rfi-close-btn", disabled: statusBusyId === r.id, onClick: () => void setRfiStatus(r, RFI_STATUS_OPEN), children: "Reopen" })), _jsxs("div", { className: "rfi-row-menu", "data-rfi-menu": true, children: [_jsx("button", { type: "button", className: "rfi-row-more", "aria-label": "More actions", "aria-expanded": menuId === r.id, onClick: () => setMenuId((current) => (current === r.id ? null : r.id)), children: "\u00B7\u00B7\u00B7" }), menuId === r.id ? (_jsxs("div", { className: "rfi-row-menu-pop", role: "menu", children: [_jsx("button", { type: "button", role: "menuitem", disabled: pdfBusyId === r.id, onClick: () => {
                                                                            setMenuId(null);
                                                                            void onDownloadPdf(r);
                                                                        }, children: "Download PDF" }), _jsx(Link, { role: "menuitem", to: `/projects/${projectId}/rfis/${r.id}`, onClick: () => setMenuId(null), children: "Edit" }), _jsx("button", { type: "button", role: "menuitem", disabled: deletingId === r.id, onClick: () => {
                                                                            setMenuId(null);
                                                                            void onDelete(r);
                                                                        }, children: deletingId === r.id ? "Deleting…" : "Delete" })] })) : null] })] }) })] }, r.id));
                            }) })] }) }))] }));
}
