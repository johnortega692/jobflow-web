import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useOutletContext, useParams } from "react-router-dom";
import { useUnsavedNavigationGuard } from "../contexts/UnsavedNavigationContext";
import { useTradeDraftDirty } from "../lib/useTradeDraftDirty";
import { DateInput } from "../components/DateInput";
import { TradeContractTabs } from "../components/jobinfo/TradeContractTabs";
import { RfiAiAssistModal } from "../components/rfi/RfiAiAssistModal";
import { RfiAttachmentsSection } from "../components/rfi/RfiAttachmentsSection";
import { RfiStatusBadge } from "../components/rfi/RfiStatusBadge";
import { formatDateDisplay, parseFlexibleDate } from "../lib/dateInputUtils";
import { logProjectActivityEvent } from "../lib/projectActivity";
import { removeRfiAttachments } from "../lib/rfiFileStorage";
import { RFI_STATUS_CLOSED, RFI_STATUS_OPEN, normalizeRfiStatus, } from "../lib/rfiStatus";
import { supabase } from "../lib/supabase";
import { downloadRfiPdf } from "../lib/rfiPdf";
import { rfiFilename } from "../lib/pdfFilenames";
import { evaluateRfiReadiness } from "../lib/rfiReadiness";
import { applyRfiProfileDefaults } from "../lib/userProfile";
import { RFI_ACTION_LABELS, RFI_IMPACT_OPTIONS, RFI_REASON_LABELS, rfiCostImpact, rfiCostImpactFlags, rfiScheduleImpact, rfiScheduleImpactFlags, } from "../lib/rfiFormLabels";
import { useLetterhead } from "../contexts/LetterheadContext";
import { applyJobInfoToRfi, coerceTransmittalContract, hasTransmittalContractSwitch, projectPrintInfoForContract, } from "../lib/jobInfo";
import { defaultRfiFormData, normalizeRfiFormData, } from "../types/database";
/** Survives leaving the editor (project nav / breadcrumb) until save, discard, or delete. */
const rfiEditorDrafts = new Map();
function parseRfiData(raw) {
    return normalizeRfiFormData(raw);
}
function formatRfiClosedDate(d = new Date()) {
    return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;
}
function startOfLocalDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function calendarDaysBetween(from, to) {
    const ms = startOfLocalDay(to).getTime() - startOfLocalDay(from).getTime();
    return Math.round(ms / 86_400_000);
}
function formatOpenedLabel(rfiDate) {
    const opened = parseFlexibleDate(rfiDate);
    if (!opened)
        return rfiDate.trim() ? `Opened ${rfiDate.trim()}` : "Opened —";
    const display = formatDateDisplay(opened);
    const days = calendarDaysBetween(opened, new Date());
    if (days === 0)
        return `Opened ${display} (today)`;
    return `Opened ${display}`;
}
function daysOpenCaption(rfiDate) {
    const opened = parseFlexibleDate(rfiDate);
    if (!opened)
        return "—";
    const days = Math.max(0, calendarDaysBetween(opened, new Date()));
    return `${days} day${days === 1 ? "" : "s"} open`;
}
function dueTimeline(dueDate) {
    const due = parseFlexibleDate(dueDate);
    if (!due)
        return null;
    const display = formatDateDisplay(due);
    const days = calendarDaysBetween(new Date(), due);
    if (days < 0) {
        const overdue = Math.abs(days);
        return {
            label: `Due ${display} — ${overdue} day${overdue === 1 ? "" : "s"} overdue`,
            tone: "overdue",
        };
    }
    if (days <= 3) {
        return {
            label: `Due ${display} — in ${days} day${days === 1 ? "" : "s"}`,
            tone: "soon",
        };
    }
    return {
        label: `Due ${display} — in ${days} day${days === 1 ? "" : "s"}`,
        tone: "neutral",
    };
}
export function RfiEditorPage() {
    const { branding, profile } = useLetterhead();
    const navigate = useNavigate();
    const { project, projectId } = useOutletContext();
    const { rfiId } = useParams();
    const seed = rfiId ? rfiEditorDrafts.get(rfiId) : undefined;
    const [rfiNumber, setRfiNumber] = useState(seed?.rfiNumber ?? "001");
    const [subject, setSubject] = useState(seed?.subject ?? "");
    const [status, setStatus] = useState(seed?.status ?? RFI_STATUS_OPEN);
    const [form, setForm] = useState(seed?.form ?? defaultRfiFormData());
    const [loading, setLoading] = useState(!seed);
    const [saving, setSaving] = useState(false);
    const [statusBusy, setStatusBusy] = useState(false);
    const [printing, setPrinting] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState(null);
    const [savedAt, setSavedAt] = useState(null);
    const [aiAssistOpen, setAiAssistOpen] = useState(false);
    const [notesOpen, setNotesOpen] = useState(seed?.notesOpen ?? false);
    const [loadedRfiId, setLoadedRfiId] = useState(seed && rfiId ? rfiId : null);
    const [discardOpen, setDiscardOpen] = useState(false);
    const notesTextareaRef = useRef(null);
    const profileRef = useRef(profile);
    profileRef.current = profile;
    const projectRef = useRef(project);
    projectRef.current = project;
    const dirtyState = useMemo(() => ({ rfiNumber, subject, status, form }), [rfiNumber, subject, status, form]);
    const { isDirty, syncBaseline, readBaseline } = useTradeDraftDirty(dirtyState, !loading);
    useEffect(() => {
        let cancelled = false;
        async function load() {
            if (!rfiId)
                return;
            if (!rfiEditorDrafts.has(rfiId))
                setLoading(true);
            const rfiRes = await supabase.from("rfis").select("*").eq("id", rfiId).single();
            if (cancelled)
                return;
            setLoading(false);
            if (rfiRes.error) {
                setError(rfiRes.error.message);
                return;
            }
            const proj = projectRef.current;
            const rfi = rfiRes.data;
            const withProfile = applyRfiProfileDefaults(parseRfiData(rfi.data), profileRef.current);
            const withJobInfo = applyJobInfoToRfi(withProfile, proj.contractor, proj.jobInfo);
            const loadedForm = { ...withJobInfo, contract: coerceTransmittalContract(proj, withJobInfo.contract) };
            const saved = {
                rfiNumber: rfi.rfi_number ?? "001",
                subject: rfi.subject ?? "",
                status: normalizeRfiStatus(rfi.status),
                form: loadedForm,
            };
            const draft = rfiEditorDrafts.get(rfiId);
            const next = draft ?? { ...saved, notesOpen: Boolean(loadedForm.impact_notes.trim()) };
            setRfiNumber(next.rfiNumber);
            setSubject(next.subject);
            setStatus(next.status);
            setForm(next.form);
            setNotesOpen(next.notesOpen);
            setLoadedRfiId(rfiId);
            syncBaseline(saved);
        }
        void load();
        return () => {
            cancelled = true;
        };
    }, [rfiId, syncBaseline]);
    useEffect(() => {
        if (loading || !rfiId || loadedRfiId !== rfiId)
            return;
        rfiEditorDrafts.set(rfiId, { rfiNumber, subject, status, form, notesOpen });
    }, [loading, rfiId, loadedRfiId, rfiNumber, subject, status, form, notesOpen]);
    useEffect(() => {
        if (notesOpen)
            notesTextareaRef.current?.focus();
    }, [notesOpen]);
    function setField(key, value) {
        setForm((prev) => ({ ...prev, [key]: value }));
    }
    const rememberSaved = useCallback((snapshot) => {
        if (rfiId) {
            rfiEditorDrafts.set(rfiId, {
                ...snapshot,
                notesOpen: Boolean(snapshot.form.impact_notes.trim()) || notesOpen,
            });
        }
        syncBaseline(snapshot);
        setSavedAt(new Date().toLocaleTimeString());
    }, [notesOpen, rfiId, syncBaseline]);
    async function persistFormData(next) {
        if (!rfiId)
            return;
        const { error: err } = await supabase
            .from("rfis")
            .update({
            data: next,
        })
            .eq("id", rfiId);
        if (err)
            throw new Error(err.message);
        rememberSaved({ rfiNumber, subject, status, form: next });
        if (projectId) {
            await logProjectActivityEvent({
                projectId,
                action: "rfi_saved",
                summary: `RFI #${rfiNumber} updated (attachments)`,
            });
        }
    }
    async function persistAttachedFiles(files) {
        const next = { ...form, attached_files: files };
        setForm(next);
        await persistFormData(next);
    }
    const saveRfi = useCallback(async () => {
        if (!rfiId)
            return false;
        setSaving(true);
        setError(null);
        const { error: err } = await supabase
            .from("rfis")
            .update({
            rfi_number: rfiNumber,
            subject,
            data: form,
            status,
        })
            .eq("id", rfiId);
        setSaving(false);
        if (err) {
            setError(err.message);
            return false;
        }
        rememberSaved({ rfiNumber, subject, status, form });
        if (projectId) {
            await logProjectActivityEvent({
                projectId,
                action: "rfi_saved",
                summary: `RFI #${rfiNumber}${subject.trim() ? ` — ${subject.trim()}` : ""} saved`,
            });
        }
        return true;
    }, [form, projectId, rememberSaved, rfiId, rfiNumber, status, subject]);
    async function onSave(e) {
        e.preventDefault();
        await saveRfi();
    }
    const onDiscardUnsaved = useCallback(() => {
        const baseline = readBaseline();
        if (!baseline)
            return;
        setRfiNumber(baseline.rfiNumber);
        setSubject(baseline.subject);
        setStatus(baseline.status);
        setForm(baseline.form);
        setNotesOpen(Boolean(baseline.form.impact_notes.trim()));
        if (rfiId) {
            rfiEditorDrafts.set(rfiId, {
                ...baseline,
                notesOpen: Boolean(baseline.form.impact_notes.trim()),
            });
        }
    }, [readBaseline, rfiId]);
    useUnsavedNavigationGuard({
        sectionLabel: `RFI ${rfiNumber}`,
        isDirty,
        onSave: saveRfi,
        onDiscard: onDiscardUnsaved,
    });
    async function markStatus(next) {
        if (!rfiId || status === next)
            return;
        setStatusBusy(true);
        setError(null);
        const nextForm = {
            ...form,
            closed_date: next === RFI_STATUS_CLOSED ? formatRfiClosedDate() : "",
        };
        const { error: err } = await supabase
            .from("rfis")
            .update({
            status: next,
            data: nextForm,
        })
            .eq("id", rfiId);
        setStatusBusy(false);
        if (err) {
            setError(err.message);
            return;
        }
        setForm(nextForm);
        setStatus(next);
        rememberSaved({ rfiNumber, subject, status: next, form: nextForm });
        if (projectId) {
            await logProjectActivityEvent({
                projectId,
                action: "rfi_status_updated",
                summary: `RFI #${rfiNumber} marked ${next}`,
            });
        }
    }
    async function onDownloadPdf() {
        if (!project)
            return;
        if (!subject.trim()) {
            setError("Enter a subject before downloading the PDF.");
            return;
        }
        if (!form.question.trim()) {
            const ok = window.confirm("Question is empty — generate PDF anyway?");
            if (!ok)
                return;
        }
        setPrinting(true);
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
                rfi_number: rfiNumber,
                subject,
                form,
                branding,
            });
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "PDF download failed");
        }
        finally {
            setPrinting(false);
        }
    }
    async function onDelete() {
        if (!rfiId || !projectId)
            return;
        if (!window.confirm(`Delete RFI ${rfiNumber}? This can't be undone.`)) {
            return;
        }
        setDeleting(true);
        setError(null);
        try {
            await removeRfiAttachments(form.attached_files.map((f) => f.storage_path));
        }
        catch {
            /* storage cleanup best-effort */
        }
        const { error: err } = await supabase.from("rfis").delete().eq("id", rfiId);
        setDeleting(false);
        if (err) {
            setError(err.message);
            return;
        }
        rfiEditorDrafts.delete(rfiId);
        await logProjectActivityEvent({
            projectId,
            action: "rfi_deleted",
            summary: `RFI #${rfiNumber}${subject.trim() ? ` — ${subject.trim()}` : ""} deleted`,
        });
        navigate(`/projects/${projectId}/rfis`);
    }
    const outputFilename = project
        ? rfiFilename(rfiNumber, subject)
        : "";
    const readiness = useMemo(() => evaluateRfiReadiness(form), [form]);
    const titleSubject = subject.trim();
    const pageTitle = titleSubject ? `RFI ${rfiNumber} · ${titleSubject}` : `RFI ${rfiNumber}`;
    const rfiLogPath = `/projects/${projectId}/rfis`;
    function onBackToRfis(event) {
        if (!isDirty)
            return;
        event.preventDefault();
        setDiscardOpen(true);
    }
    function keepEditing() {
        setDiscardOpen(false);
    }
    function discardAndLeave() {
        onDiscardUnsaved();
        setDiscardOpen(false);
        navigate(rfiLogPath);
    }
    const dueInfo = dueTimeline(form.due_date);
    const ballInCourt = form.to_name.trim() || "—";
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading RFI\u2026" });
    return (_jsxs("div", { className: "page stack rfi-editor-page", children: [_jsxs("header", { className: "stack rfi-editor-header", children: [_jsxs("div", { className: "rfi-editor-title-row", children: [_jsxs("div", { className: "rfi-editor-title-main", children: [_jsx(Link, { className: "rfi-editor-back", to: rfiLogPath, "aria-label": "Back to RFIs", title: "Back to RFIs", onClick: onBackToRfis, children: _jsx("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": true, children: _jsx("path", { d: "m15 18-6-6 6-6" }) }) }), _jsx("h1", { children: pageTitle })] }), hasTransmittalContractSwitch(project) && (_jsx("div", { className: "rfi-editor-title-actions", children: _jsx(TradeContractTabs, { project: project, value: form.contract, onChange: (contract) => setField("contract", contract) }) }))] }), _jsxs("div", { className: "rfi-editor-timeline rfi-editor-timeline--indented", "aria-label": "RFI timeline", children: [_jsx(RfiStatusBadge, { status: status }), _jsx("span", { className: "rfi-editor-timeline-sep", "aria-hidden": true, children: "\u00B7" }), _jsx("span", { children: formatOpenedLabel(form.rfi_date) }), dueInfo && (_jsxs(_Fragment, { children: [_jsx("span", { className: "rfi-editor-timeline-sep", "aria-hidden": true, children: "\u00B7" }), _jsx("span", { className: `rfi-editor-due-pill${dueInfo.tone === "soon"
                                            ? " rfi-editor-due-pill--soon"
                                            : dueInfo.tone === "overdue"
                                                ? " rfi-editor-due-pill--overdue"
                                                : ""}`, children: dueInfo.label })] })), _jsx("span", { className: "rfi-editor-timeline-sep", "aria-hidden": true, children: "\u00B7" }), _jsxs("span", { children: ["Ball in court: ", ballInCourt] })] })] }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: "rfi-editor-layout", children: [_jsx("div", { className: "rfi-editor-main", children: _jsxs("form", { id: "rfi-form", className: "stack", onSubmit: onSave, children: [_jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "grid-3", children: [_jsxs("label", { children: ["RFI #", _jsx("input", { value: rfiNumber, onChange: (e) => setRfiNumber(e.target.value) })] }), _jsxs("label", { children: ["Date", _jsx(DateInput, { value: form.rfi_date, onChange: (v) => setField("rfi_date", v) })] }), _jsxs("label", { children: ["Due date", _jsx(DateInput, { value: form.due_date, onChange: (v) => setField("due_date", v) })] })] }), _jsxs("label", { children: ["Subject", _jsx("input", { value: subject, onChange: (e) => setSubject(e.target.value), required: true })] }), _jsxs("div", { className: "grid-2", children: [_jsxs("label", { children: ["To", _jsx("input", { value: form.to_name, onChange: (e) => setField("to_name", e.target.value) }), !form.to_name.trim() && project?.contractor.trim() && (_jsx("span", { className: "muted small", children: "Defaults from Job setup \u2192 GC (contractor)" }))] }), _jsxs("label", { children: ["Attn", _jsx("input", { value: form.attn_name, onChange: (e) => setField("attn_name", e.target.value) }), !form.attn_name.trim() &&
                                                            (project?.jobInfo.gc_pm.trim() || project?.jobInfo.gc_superintendent.trim()) && (_jsx("span", { className: "muted small", children: "Defaults from Job setup \u2192 GC PM / super" }))] }), _jsxs("label", { children: ["From", _jsx("input", { value: form.from_name, onChange: (e) => setField("from_name", e.target.value) }), !form.from_name.trim() && profile.name.trim() && (_jsx("span", { className: "muted small", children: "Defaults from Settings \u2192 Your profile" }))] }), _jsxs("label", { children: ["Spec ref", _jsx("input", { value: form.spec_ref, onChange: (e) => setField("spec_ref", e.target.value) })] }), _jsxs("label", { children: ["Drawing ref", _jsx("input", { value: form.drawing_ref, onChange: (e) => setField("drawing_ref", e.target.value) })] }), _jsxs("label", { children: ["Detail #", _jsx("input", { value: form.detail_no, onChange: (e) => setField("detail_no", e.target.value) })] })] })] }), _jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "row-between wrap", children: [_jsx("h2", { children: "Question" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => {
                                                        if (!form.question.trim()) {
                                                            setError("Fill in the Request field first, then open AI Assist.");
                                                            return;
                                                        }
                                                        setError(null);
                                                        setAiAssistOpen(true);
                                                    }, children: "\u2726 AI Assist" })] }), _jsxs("label", { children: ["Request / question", _jsx("textarea", { rows: 8, value: form.question, onChange: (e) => setField("question", e.target.value), placeholder: "Describe the RFI question\u2026" })] }), _jsxs("div", { className: "rfi-chip-group", children: [_jsx("h3", { className: "rfi-chip-group-label", children: "Reason for request" }), _jsx("div", { className: "rfi-chip-row", role: "group", "aria-label": "Reason for request", children: Object.keys(RFI_REASON_LABELS).map((key) => {
                                                        const selected = form[key];
                                                        return (_jsxs("button", { type: "button", className: `rfi-chip${selected ? " rfi-chip--selected" : ""}`, "aria-pressed": selected, onClick: () => setField(key, !selected), children: [selected ? _jsx("span", { className: "rfi-chip-check", "aria-hidden": "true", children: "\u2713" }) : null, RFI_REASON_LABELS[key]] }, key));
                                                    }) })] }), _jsxs("div", { className: "rfi-chip-group", children: [_jsx("h3", { className: "rfi-chip-group-label", children: "Action requested" }), _jsx("div", { className: "rfi-chip-row", role: "group", "aria-label": "Action requested", children: Object.keys(RFI_ACTION_LABELS).map((key) => {
                                                        const selected = form[key];
                                                        return (_jsxs("button", { type: "button", className: `rfi-chip${selected ? " rfi-chip--selected" : ""}`, "aria-pressed": selected, onClick: () => setField(key, !selected), children: [selected ? _jsx("span", { className: "rfi-chip-check", "aria-hidden": "true", children: "\u2713" }) : null, RFI_ACTION_LABELS[key]] }, key));
                                                    }) })] })] }), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Impact" }), _jsxs("div", { className: "rfi-impact-row", children: [_jsx("span", { className: "rfi-impact-row-label", children: "Cost" }), _jsx("div", { className: "rfi-impact-seg", role: "radiogroup", "aria-label": "Cost impact", children: RFI_IMPACT_OPTIONS.map(({ value, label }) => {
                                                        const selected = rfiCostImpact(form) === value;
                                                        return (_jsx("button", { type: "button", role: "radio", "aria-checked": selected, className: `rfi-chip rfi-chip--impact-${value}${selected ? " rfi-chip--selected" : ""}`, onClick: () => setForm((prev) => ({ ...prev, ...rfiCostImpactFlags(value) })), children: label }, value));
                                                    }) }), (rfiCostImpact(form) === "increase" || rfiCostImpact(form) === "decrease") && (_jsxs("label", { className: "rfi-impact-amount", children: [_jsx("span", { className: "sr-only", children: "Cost amount optional" }), _jsx("input", { value: form.cost_change, onChange: (e) => setField("cost_change", e.target.value), placeholder: "$ amount (optional)" })] }))] }), _jsxs("div", { className: "rfi-impact-row", children: [_jsx("span", { className: "rfi-impact-row-label", children: "Schedule" }), _jsx("div", { className: "rfi-impact-seg", role: "radiogroup", "aria-label": "Schedule impact", children: RFI_IMPACT_OPTIONS.map(({ value, label }) => {
                                                        const selected = rfiScheduleImpact(form) === value;
                                                        return (_jsx("button", { type: "button", role: "radio", "aria-checked": selected, className: `rfi-chip rfi-chip--impact-${value}${selected ? " rfi-chip--selected" : ""}`, onClick: () => setForm((prev) => ({ ...prev, ...rfiScheduleImpactFlags(value) })), children: label }, value));
                                                    }) }), (rfiScheduleImpact(form) === "increase" || rfiScheduleImpact(form) === "decrease") && (_jsxs("label", { className: "rfi-impact-amount", children: [_jsx("span", { className: "sr-only", children: "Schedule days optional" }), _jsx("input", { value: form.sched_change, onChange: (e) => setField("sched_change", e.target.value), placeholder: "Days (optional, working days)" })] }))] })] }), form.pdf_show_solution && (_jsxs("section", { className: "card stack", children: [_jsxs("h2", { children: ["Recommendation", " ", _jsx("span", { className: "muted small rfi-editor-card-hint", children: "Contractor's recommended resolution" })] }), _jsx("textarea", { rows: 4, value: form.solution_text, onChange: (e) => setField("solution_text", e.target.value), "aria-label": "Contractor's recommended resolution" })] })), _jsx("section", { className: `card stack${notesOpen ? "" : " rfi-notes-card--collapsed"}`, children: notesOpen ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "row-between wrap rfi-notes-card-head", children: [_jsxs("h2", { children: ["Internal notes", form.impact_notes.trim() ? (_jsx("span", { className: "rfi-notes-has-indicator", title: "Has note", "aria-label": "Has note" })) : null, " ", _jsx("span", { className: "muted small rfi-editor-card-hint", children: "Not printed on the RFI PDF." })] }), !form.impact_notes.trim() && (_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setNotesOpen(false), children: "Collapse" }))] }), _jsxs("label", { children: ["Notes", _jsx("textarea", { ref: notesTextareaRef, rows: 4, value: form.impact_notes, onChange: (e) => setField("impact_notes", e.target.value) })] })] })) : (_jsxs("button", { type: "button", className: "rfi-notes-add-row", onClick: () => setNotesOpen(true), children: [_jsx("span", { className: "rfi-notes-add-label", children: "\uFF0B Add internal note" }), _jsx("span", { className: "muted small", children: "Not printed on the RFI PDF." })] })) }), projectId && rfiId && (_jsx(RfiAttachmentsSection, { projectId: projectId, rfiId: rfiId, form: form, setField: setField, onFilesPersisted: persistAttachedFiles, onError: (message) => setError(message || null) }))] }) }), _jsxs("aside", { className: "stack rfi-editor-rail", "aria-label": "RFI actions", children: [_jsxs("section", { className: "card stack rfi-editor-rail-card", children: [_jsx("h3", { children: "Status" }), _jsxs("div", { className: "rfi-editor-status-row", children: [_jsx(RfiStatusBadge, { status: status }), _jsx("p", { className: "muted small rfi-editor-status-caption", children: daysOpenCaption(form.rfi_date) })] }), status === RFI_STATUS_OPEN ? (_jsx("button", { type: "button", className: "btn btn-success-soft btn-small", disabled: statusBusy || saving || deleting, onClick: () => void markStatus(RFI_STATUS_CLOSED), children: "Mark closed" })) : (_jsx("button", { type: "button", className: "btn btn-secondary btn-small", disabled: statusBusy || saving || deleting, onClick: () => void markStatus(RFI_STATUS_OPEN), children: "Reopen" })), savedAt && _jsxs("p", { className: "muted small", children: ["Saved ", savedAt] })] }), _jsxs("section", { className: "card stack rfi-editor-rail-card", children: [_jsx("h3", { children: "PDF options" }), _jsxs("div", { className: "stack rfi-editor-rail-checks", children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: form.pdf_show_solution, onChange: (e) => setField("pdf_show_solution", e.target.checked) }), "Recommendation"] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: form.pdf_show_response, onChange: (e) => setField("pdf_show_response", e.target.checked) }), "Response space (for GC)"] })] }), _jsx("ul", { className: "rfi-readiness-list", "aria-label": "PDF readiness", children: readiness.map((item) => {
                                            const tone = item.ok
                                                ? "ok"
                                                : item.optional
                                                    ? "optional"
                                                    : "warn";
                                            return (_jsxs("li", { className: `rfi-readiness-item rfi-readiness-item--${tone}`, children: [_jsx("span", { className: "rfi-readiness-mark", "aria-hidden": "true", children: item.ok ? "✓" : item.optional ? "·" : "!" }), _jsx("span", { children: item.label })] }, item.id));
                                        }) }), _jsxs("div", { className: "stack rfi-editor-rail-actions", children: [_jsxs("span", { className: "paint-toolbar-download-wrap pdf-filename-hover", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: printing || saving, onClick: () => void onDownloadPdf(), children: printing ? "Generating…" : "Download PDF" }), _jsx("span", { className: "paint-toolbar-download-tip", role: "tooltip", children: outputFilename })] }), _jsx("button", { type: "submit", form: "rfi-form", className: "btn btn-secondary", disabled: saving || printing || deleting, children: saving ? "Saving…" : "Save RFI" })] })] }), _jsx("button", { type: "button", className: "rfi-editor-delete-link", disabled: deleting || saving || printing, onClick: () => void onDelete(), children: deleting ? "Deleting…" : "Delete RFI…" })] })] }), discardOpen ? (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: keepEditing, children: _jsxs("div", { className: "modal card stack", role: "alertdialog", "aria-labelledby": "rfi-discard-title", "aria-describedby": "rfi-discard-desc", onClick: (event) => event.stopPropagation(), children: [_jsx("h3", { id: "rfi-discard-title", children: "Discard unsaved changes?" }), _jsx("p", { id: "rfi-discard-desc", className: "muted small", children: "Your edits to this RFI will be lost." }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: discardAndLeave, children: "Discard" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: keepEditing, children: "Keep editing" })] })] }) })) : null, aiAssistOpen && (_jsx(RfiAiAssistModal, { projectName: project.job_name, subject: subject, question: form.question, solutionText: form.solution_text, onApply: (q, sol, subj) => {
                    setField("question", q);
                    if (sol)
                        setField("solution_text", sol);
                    if (subj)
                        setSubject(subj);
                    setAiAssistOpen(false);
                }, onClose: () => setAiAssistOpen(false) }))] }));
}
