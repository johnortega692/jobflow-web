import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { UnsavedChangesDialog } from "../UnsavedChangesDialog";
import { useUnsavedNavigationGuard } from "../../contexts/UnsavedNavigationContext";
import { wcTrackerJobNumber } from "../../lib/jobInfo";
import { reloadProject, resolveWcTrackerLines, saveWcTrackerLines, updatePaintTrackerFromSpecialOrders, } from "../../lib/fieldTrackerProject";
import { applyWcLineStage, WC_LINE_STAGES, wcFieldStatus, wcOverallStatus, wcPillClass, wcStatusLabel, } from "../../lib/fieldTrackerStatus";
import { installReady, installReadyCount, panelFabricationBlocked } from "../../lib/wcComponents";
import { normalizePaintSubmittal, parseProjectTradeData } from "../../types/tradeDocuments";
import { createEmptyWcTrackerLine, trackerLineTrade } from "../../types/fieldTracker";
import { ensurePackageShareToken } from "../../lib/materialPackageLabel";
import { PackageLabelDialog } from "./PackageLabelDialog";
import { WcTrackerLineInlineEditor } from "./WcTrackerLineInlineEditor";
function formatListDate(value) {
    const v = value.trim();
    if (!v)
        return "—";
    if (/^\d{4}-\d{2}-\d{2}/.test(v)) {
        const d = new Date(v.length === 10 ? `${v}T12:00:00` : v);
        if (!Number.isNaN(d.getTime())) {
            return d.toLocaleDateString("en-US", { month: "numeric", day: "numeric", year: "numeric" });
        }
    }
    return v;
}
export function WcTrackerStatusSection({ project, projectId, onOpenJobSetup, onProjectUpdate, onRegisterLeave, lineTrade = "wallcovering", }) {
    const paint = lineTrade === "paint";
    const materialName = paint ? "paint" : "wallcovering";
    const [lines, setLines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [lineSaving, setLineSaving] = useState(false);
    const [error, setError] = useState(null);
    /** In-place row editor: mode "edit" expands an existing row; "add" appends a draft row. */
    const [editing, setEditing] = useState(null);
    const baselineRef = useRef(null);
    const [leavePrompt, setLeavePrompt] = useState(null);
    const [labelLine, setLabelLine] = useState(null);
    const jobNumber = wcTrackerJobNumber(project);
    const resolved = useMemo(() => {
        const trade = parseProjectTradeData(project.data);
        return resolveWcTrackerLines(trade).filter((line) => trackerLineTrade(line) === lineTrade);
    }, [lineTrade, project.data]);
    useEffect(() => {
        setLines(resolved);
        setLoading(false);
    }, [resolved]);
    useEffect(() => {
        if (!paint)
            return;
        let cancelled = false;
        void (async () => {
            const trade = parseProjectTradeData(project.data);
            const items = normalizePaintSubmittal(trade.paint_submittal).items;
            if (!items.some((item) => item.special_order))
                return;
            const result = await updatePaintTrackerFromSpecialOrders(projectId, items);
            if (cancelled || result.error || (!result.added && !result.updated))
                return;
            const next = await reloadProject(projectId);
            if (!cancelled && next)
                onProjectUpdate?.(next);
        })();
        return () => {
            cancelled = true;
        };
    }, [onProjectUpdate, paint, project.data, projectId]);
    const overallStatus = useMemo(() => wcOverallStatus(lines), [lines]);
    const ready = useMemo(() => installReadyCount(lines), [lines]);
    const persistLines = useCallback(async (nextLines, summary = "Wallcovering tracker updated") => {
        setLineSaving(true);
        setError(null);
        const cloudErr = await saveWcTrackerLines(projectId, nextLines, summary, { replaceTrades: [lineTrade] });
        setLineSaving(false);
        if (cloudErr) {
            setError(cloudErr);
            return false;
        }
        setLines(nextLines);
        const next = await reloadProject(projectId);
        if (next)
            onProjectUpdate?.(next);
        return true;
    }, [lineTrade, onProjectUpdate, projectId]);
    const isDirty = editing != null && baselineRef.current !== JSON.stringify(editing.line);
    function beginEdit(mode, line) {
        baselineRef.current = JSON.stringify(line);
        setEditing({ mode, line });
    }
    function requestLeave(proceed) {
        if (lineSaving)
            return;
        if (!isDirty) {
            proceed();
            return;
        }
        setLeavePrompt(() => proceed);
    }
    const requestLeaveRef = useRef(requestLeave);
    requestLeaveRef.current = requestLeave;
    useEffect(() => {
        if (!onRegisterLeave)
            return;
        onRegisterLeave((proceed) => requestLeaveRef.current(proceed));
        return () => onRegisterLeave(null);
    }, [onRegisterLeave]);
    function openAdd() {
        const start = () => {
            beginEdit("add", createEmptyWcTrackerLine(lineTrade));
        };
        if (editing && isDirty)
            requestLeave(start);
        else
            start();
    }
    /** Row click / chevron: expand this row's editor (closing any other), or collapse it. */
    function toggleRow(line) {
        if (lineSaving)
            return;
        if (editing?.mode === "edit" && editing.line.id === line.id) {
            requestLeave(() => setEditing(null));
            return;
        }
        const open = () => beginEdit("edit", { ...line });
        if (editing && isDirty)
            requestLeave(open);
        else
            open();
    }
    function closeEditor() {
        requestLeave(() => setEditing(null));
    }
    async function onEditorSave() {
        if (!editing)
            return false;
        const draftLine = editing.line;
        const label = draftLine.label.trim();
        const name = draftLine.wallcoveringName.trim();
        if (!label && !name) {
            setError(`Enter a label or ${materialName} name.`);
            return false;
        }
        if (draftLine.revision && !draftLine.revisionNotes.trim()) {
            setError(`Enter revision notes for this ${materialName} before saving.`);
            return false;
        }
        const nextLines = editing.mode === "add"
            ? [...lines, draftLine]
            : lines.map((l) => (l.id === draftLine.id ? draftLine : l));
        const lineLabel = draftLine.label.trim() || draftLine.wallcoveringName.trim() || "Line";
        const summary = editing.mode === "add"
            ? `Added ${materialName} line: ${lineLabel}`
            : `Updated ${materialName} line: ${lineLabel}`;
        const ok = await persistLines(nextLines, summary);
        if (ok) {
            baselineRef.current = null;
            setEditing(null);
        }
        return ok;
    }
    async function onPrintPackages() {
        if (!editing)
            return;
        const draftLine = ensurePackageShareToken(editing.line);
        const label = draftLine.label.trim();
        const name = draftLine.wallcoveringName.trim();
        if (!label && !name) {
            setError(`Enter a label or ${materialName} name.`);
            return;
        }
        if (draftLine.revision && !draftLine.revisionNotes.trim()) {
            setError(`Enter revision notes for this ${materialName} before saving.`);
            return;
        }
        const nextLines = editing.mode === "add"
            ? [...lines.filter((line) => line.id !== draftLine.id), draftLine]
            : lines.map((line) => (line.id === draftLine.id ? draftLine : line));
        const lineLabel = label || name;
        const ok = await persistLines(nextLines, `Package label for ${lineLabel}`);
        if (!ok)
            return;
        baselineRef.current = JSON.stringify(draftLine);
        setEditing({ mode: "edit", line: draftLine });
        setLabelLine(draftLine);
    }
    useUnsavedNavigationGuard({
        enabled: editing != null,
        sectionLabel: "this wallcovering line",
        isDirty,
        onSave: () => onEditorSave(),
        onDiscard: () => {
            baselineRef.current = null;
            setEditing(null);
            setError(null);
        },
    });
    async function onLineStageChange(line, stage) {
        if ((stage === "Material Ordered" || stage === "Delivered") && panelFabricationBlocked(line)) {
            setError("Fabric has to reach the fabricator before these panels can start fabrication.");
            return;
        }
        const nextLine = applyWcLineStage(line, stage);
        if (stage === "Needs Revision" && !nextLine.revisionNotes.trim()) {
            const openForNotes = () => {
                const saved = lines.find((l) => l.id === line.id);
                baselineRef.current = JSON.stringify(saved ?? line);
                setEditing({ mode: "edit", line: nextLine });
                setError(`Add revision notes for this ${materialName}, then save the line.`);
            };
            if (editing && isDirty && editing.line.id !== line.id) {
                requestLeave(openForNotes);
                return;
            }
            openForNotes();
            return;
        }
        const nextLines = lines.map((l) => (l.id === line.id ? nextLine : l));
        const label = line.label.trim() || line.wallcoveringName.trim() || "Line";
        await persistLines(nextLines, `${paint ? "Paint" : "Wallcovering"} line status: ${label} → ${wcStatusLabel(stage)}`);
    }
    async function onEditorDelete() {
        if (!editing || editing.mode !== "edit")
            return;
        const draftLine = editing.line;
        const label = draftLine.label.trim() || draftLine.wallcoveringName.trim() || "this line";
        if (!window.confirm(`Delete "${label}" from this job?`))
            return;
        const nextLines = lines.filter((l) => l.id !== draftLine.id);
        const ok = await persistLines(nextLines);
        if (ok)
            setEditing(null);
    }
    const isAdding = editing?.mode === "add";
    const expandedId = editing?.mode === "edit" ? editing.line.id : null;
    const editorRow = editing ? (_jsx("tr", { className: "wc-tracker-editor-row is-open", children: _jsx("td", { colSpan: paint ? 6 : 7, children: _jsx(WcTrackerLineInlineEditor, { line: editing.line, mode: editing.mode, saving: lineSaving, kind: lineTrade, onChange: (next) => setEditing((cur) => (cur ? { ...cur, line: { ...next, trade: lineTrade } } : cur)), onSave: () => void onEditorSave(), onCancel: closeEditor, onDelete: editing.mode === "edit" ? () => void onEditorDelete() : undefined, onPrintLabels: paint ? undefined : () => void onPrintPackages() }) }) })) : null;
    let body;
    if (!paint && !jobNumber) {
        body = (_jsxs("p", { className: "muted small", children: ["Add a wallcovering job number in", " ", onOpenJobSetup ? (_jsx("button", { type: "button", className: "link-btn", onClick: onOpenJobSetup, children: "job setup" })) : ("job setup"), " ", "to manage wallcovering tracker status."] }));
    }
    else if (loading) {
        body = _jsx("p", { className: "muted small", children: "Loading wallcovering tracker\u2026" });
    }
    else {
        body = (_jsxs(_Fragment, { children: [_jsxs("div", { className: "wc-tracker-overall-status", "aria-label": "Overall wallcovering status", children: [_jsx("span", { className: "muted small", children: "Overall status" }), _jsx("span", { className: `pill ${wcPillClass(overallStatus)}`, children: wcStatusLabel(overallStatus) }), _jsxs("span", { className: "muted small", children: ["Based on the least-advanced of ", lines.length, " material", lines.length === 1 ? "" : "s"] })] }), !lines.length && !isAdding ? (_jsxs(_Fragment, { children: [_jsx("p", { className: "muted small", children: paint ? (_jsxs(_Fragment, { children: ["No special-order paint yet. Turn on Track for a finish in the", " ", _jsx(Link, { to: `/projects/${projectId}/submittals/paint`, children: "Paint" }), " submittal and it shows up here."] })) : (_jsxs(_Fragment, { children: ["No wallcovering materials yet. Add lines here or copy from the", " ", _jsx(Link, { to: `/projects/${projectId}/submittals/wallcovering`, children: "Wallcovering" }), " submittal."] })) }), _jsx("div", { className: "row-gap wrap paint-tracker-toolbar", children: _jsx("button", { type: "button", className: "btn btn-primary btn-sm", onClick: openAdd, children: "Add line" }) })] })) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "row-between wrap wc-tracker-list-toolbar", children: [_jsxs("span", { className: "muted small", children: [lines.length, " material", lines.length === 1 ? "" : "s", ready.total > 0 ? ` · ${ready.ready} of ${ready.total} lines ready` : "", overallStatus ? ` · ${wcStatusLabel(overallStatus)}` : ""] }), _jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: lineSaving || isAdding, onClick: openAdd, children: "Add line" })] }), _jsx("div", { className: "wc-tracker-list-wrap", children: _jsxs("table", { className: "wc-tracker-list", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Label" }), _jsx("th", { children: paint ? "Paint" : "Wallcovering" }), _jsx("th", { children: "Status" }), paint ? null : _jsx("th", { children: "Install ready" }), _jsx("th", { children: "Install" }), _jsx("th", { children: "Ordered" }), _jsx("th", { "aria-label": "Actions" })] }) }), _jsxs("tbody", { children: [lines.map((line) => {
                                                const isOpen = expandedId === line.id;
                                                const displayLine = isOpen && editing ? editing.line : line;
                                                const fieldStatus = wcFieldStatus(displayLine);
                                                const readyState = installReady(displayLine);
                                                const lineName = displayLine.label.trim() || displayLine.wallcoveringName.trim() || "line";
                                                return (_jsxs(Fragment, { children: [_jsxs("tr", { className: `wc-tracker-line-row${isOpen ? " wc-tracker-line-row--open is-open" : ""}`, onClick: () => toggleRow(line), children: [_jsx("td", { children: displayLine.label.trim() || "—" }), _jsxs("td", { children: [displayLine.wallcoveringName.trim() || "—", displayLine.panels && " ⚠️"] }), _jsx("td", { onClick: (e) => e.stopPropagation(), children: _jsx("select", { className: `wc-tracker-status-select pill ${wcPillClass(fieldStatus)}`, value: fieldStatus, disabled: lineSaving, "aria-label": `Status for ${lineName}`, onChange: (e) => void onLineStageChange(line, e.target.value), children: WC_LINE_STAGES.map((s) => (_jsx("option", { value: s, children: wcStatusLabel(s) }, s))) }) }), paint ? null : (_jsx("td", { children: readyState.ready
                                                                        ? "Ready"
                                                                        : readyState.waiting
                                                                            ? `Waiting: ${readyState.waiting}`
                                                                            : "—" })), _jsx("td", { children: formatListDate(displayLine.installDate) }), _jsx("td", { children: formatListDate(displayLine.dateOrdered) }), _jsx("td", { className: "wc-tracker-list-actions", children: _jsx("button", { type: "button", className: `wc-tracker-row-chevron${isOpen ? " wc-tracker-row-chevron--open" : ""}`, disabled: lineSaving, "aria-expanded": isOpen, "aria-label": isOpen ? `Close editor for ${lineName}` : `Edit ${lineName}`, title: isOpen ? "Close editor" : "Edit line", onClick: (e) => {
                                                                            e.stopPropagation();
                                                                            toggleRow(line);
                                                                        }, children: _jsx("svg", { width: "14", height: "14", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: _jsx("path", { d: "M9 6l6 6-6 6" }) }) }) })] }), isOpen && editorRow] }, line.id));
                                            }), isAdding && editorRow] })] }) })] }))] }));
    }
    async function confirmLeaveSave() {
        const proceed = leavePrompt;
        const ok = await onEditorSave();
        if (!ok || !proceed)
            return;
        setLeavePrompt(null);
        proceed();
    }
    function confirmLeaveDiscard() {
        const proceed = leavePrompt;
        if (!proceed)
            return;
        baselineRef.current = null;
        setEditing(null);
        setError(null);
        setLeavePrompt(null);
        proceed();
    }
    return (_jsxs("div", { className: "stack paint-tracker-section paint-tracker-section--dashboard", children: [paint ? _jsx("h3", { className: "job-dashboard-section-title", children: "Special orders" }) : null, error && _jsx("div", { className: "banner banner-error", children: error }), body, labelLine ? (_jsx(PackageLabelDialog, { project: project, line: labelLine, onClose: () => setLabelLine(null) })) : null, leavePrompt && (_jsx(UnsavedChangesDialog, { targetLabel: paint ? "this paint line" : "this wallcovering line", saving: lineSaving, stayHint: "keep editing", onSave: () => void confirmLeaveSave(), onDiscard: confirmLeaveDiscard, onCancel: () => setLeavePrompt(null) }))] }));
}
