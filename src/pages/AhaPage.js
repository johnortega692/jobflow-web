import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { AhaCompetentPersonsTable } from "../components/aha/AhaCompetentPersonsTable";
import { AhaConsiderationsCard } from "../components/aha/AhaConsiderationsCard";
import { AhaEmergencyCard } from "../components/aha/AhaEmergencyCard";
import { AhaEquipmentTable } from "../components/aha/AhaEquipmentTable";
import { AhaProductsCard } from "../components/aha/AhaProductsCard";
import { AhaLibraryModal } from "../components/aha/AhaLibraryModal";
import { AhaReviewLog } from "../components/aha/AhaReviewLog";
import { AhaStepRow } from "../components/aha/AhaStepRow";
import { RacBadge } from "../components/aha/RacBadge";
import { SegmentedControl } from "../components/SegmentedControl";
import { FlagSwitch } from "../components/jobinfo/StageStepper";
import { useLetterhead } from "../contexts/LetterheadContext";
import { useUnsavedNavigationGuard } from "../contexts/UnsavedNavigationContext";
import { createProjectAhaFromLibrary, deleteProjectAha, listLibrary, listProjectAhas, updateProjectAha, } from "../lib/aha/api";
import { downloadAhaPdf } from "../lib/aha/ahaPdf";
import { cloneCompetentPersons, cloneEquipmentRows, mergeCompetentPersons, mergeConsiderations, mergeEquipmentRows, } from "../lib/aha/equipmentRows";
import { emptyEmergency, emergencyComplete, loadProjectEmergency, saveProjectEmergency, } from "../lib/aha/emergency";
import { formatAddress } from "../lib/aha/format";
import { mergePulledProducts, productsFromJob } from "../lib/aha/jobProducts";
import { DEFAULT_STANDARD_PPE, parseStandardPpe } from "../lib/aha/ppe";
import { loadOrgSettingsBlob } from "../lib/orgSettings";
import { supabase } from "../lib/supabase";
import { parseProjectTradeData } from "../types/tradeDocuments";
import { ahaPdfFilename, ahaReadiness, ahaScopeLabel, RAC_KEY, blankAhaStep, cleanAhaStep, copyLibrarySteps, } from "../lib/aha/display";
import { RAC_COLORS, ahaNumber, overallRac } from "../lib/aha/rac";
import { useTradeDraftDirty } from "../lib/useTradeDraftDirty";
import "../components/aha/aha-editor.css";
const STATUS_OPTIONS = [
    { value: "draft", label: "Draft" },
    { value: "submitted", label: "Submitted" },
    { value: "accepted", label: "Accepted" },
];
const STANDARD_OPTIONS = [
    { value: "calosha", label: "Cal/OSHA" },
    { value: "em385", label: "EM 385-1-1" },
];
function cloneAha(aha) {
    return structuredClone(aha);
}
export function AhaPage() {
    const { project, projectId } = useOutletContext();
    const { profile, settings } = useLetterhead();
    const [library, setLibrary] = useState([]);
    const [ahas, setAhas] = useState([]);
    const [draft, setDraft] = useState(null);
    const [selectedId, setSelectedId] = useState(null);
    const [libraryModal, setLibraryModal] = useState(null);
    const [switcherOpen, setSwitcherOpen] = useState(false);
    const switcherRef = useRef(null);
    const [expandedIds, setExpandedIds] = useState([]);
    const [section, setSection] = useState("steps");
    const [editingName, setEditingName] = useState(false);
    const [nameBeforeEdit, setNameBeforeEdit] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [statusSaving, setStatusSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [printing, setPrinting] = useState(false);
    const [creating, setCreating] = useState(false);
    const [emergency, setEmergency] = useState(emptyEmergency);
    const [standardPpe, setStandardPpe] = useState(DEFAULT_STANDARD_PPE);
    const [pullingProducts, setPullingProducts] = useState(false);
    const [error, setError] = useState(null);
    const statusSavingRef = useRef(false);
    const printingRef = useRef(false);
    const [dragFrom, setDragFrom] = useState(null);
    const [dragOver, setDragOver] = useState(null);
    const { isDirty, syncBaseline, readBaseline } = useTradeDraftDirty(draft, draft !== null);
    const commitSelection = useCallback((next) => {
        if (!next) {
            setDraft(null);
            setSelectedId(null);
            setExpandedIds([]);
            setEditingName(false);
            return;
        }
        const copy = cloneAha(next);
        syncBaseline(copy);
        setDraft(copy);
        setSelectedId(copy.id);
        setExpandedIds([]);
        setEditingName(false);
    }, [syncBaseline]);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        setDraft(null);
        setSelectedId(null);
        setExpandedIds([]);
        void (async () => {
            try {
                const [templates, rows, emergencyInfo, org] = await Promise.all([
                    listLibrary(),
                    listProjectAhas(projectId),
                    loadProjectEmergency(projectId),
                    loadOrgSettingsBlob(),
                ]);
                if (cancelled)
                    return;
                setLibrary(templates);
                setAhas(rows);
                setEmergency(emergencyInfo);
                setStandardPpe(parseStandardPpe(org.aha_standard_ppe));
                if (rows[0]) {
                    const copy = cloneAha(rows[0]);
                    setDraft(copy);
                    setSelectedId(copy.id);
                }
            }
            catch (err) {
                if (!cancelled)
                    setError(err instanceof Error ? err.message : "Could not load AHAs.");
            }
            finally {
                if (!cancelled)
                    setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [projectId]);
    const persist = useCallback(async (skipConfirm) => {
        if (!draft)
            return false;
        const readiness = ahaReadiness(draft, emergency);
        if (!skipConfirm && readiness.confirmMessage && !window.confirm(readiness.confirmMessage)) {
            return false;
        }
        setSaving(true);
        setError(null);
        try {
            const saved = await updateProjectAha(draft.id, {
                name: draft.name,
                scope: draft.scope,
                csi: draft.csi,
                status: draft.status,
                competent_person: draft.competent_person,
                considerations: draft.considerations,
                equipment_rows: draft.equipment_rows,
                competent_persons: draft.competent_persons,
                project_manager: draft.project_manager,
                superintendent: draft.superintendent,
                foreman: draft.foreman,
                reviewed_by: draft.reviewed_by,
                notes: draft.notes,
                review_log: draft.review_log,
                products: draft.products,
                extra_ppe: draft.extra_ppe,
                steps: draft.steps.map(cleanAhaStep),
                options: draft.options,
                library_ids: draft.library_ids,
            });
            syncBaseline(saved);
            setDraft(saved);
            setAhas((rows) => rows.map((row) => (row.id === saved.id ? saved : row)));
            setExpandedIds([]);
            return true;
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not save this AHA.");
            return false;
        }
        finally {
            setSaving(false);
        }
    }, [draft, emergency, syncBaseline]);
    const onDiscardUnsaved = useCallback(() => {
        const baseline = readBaseline();
        if (baseline)
            setDraft(baseline);
        setExpandedIds([]);
        setEditingName(false);
    }, [readBaseline]);
    useUnsavedNavigationGuard({
        sectionLabel: "Activity Hazard Analysis",
        isDirty,
        onSave: () => persist(true),
        onDiscard: onDiscardUnsaved,
    });
    useEffect(() => {
        if (!switcherOpen)
            return;
        function onPointer(event) {
            if (!switcherRef.current?.contains(event.target))
                setSwitcherOpen(false);
        }
        function onKey(event) {
            if (event.key === "Escape")
                setSwitcherOpen(false);
        }
        document.addEventListener("mousedown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [switcherOpen]);
    function confirmDiscard() {
        if (!isDirty)
            return true;
        return window.confirm("Discard unsaved changes to this AHA?");
    }
    function selectAha(id) {
        if (id === selectedId)
            return;
        if (!confirmDiscard())
            return;
        const row = ahas.find((aha) => aha.id === id);
        if (row)
            commitSelection(row);
    }
    async function onStatus(status) {
        if (!draft || draft.status === status || statusSavingRef.current)
            return;
        const previous = draft.status;
        const baseline = readBaseline();
        statusSavingRef.current = true;
        setDraft({ ...draft, status });
        if (baseline)
            syncBaseline({ ...baseline, status });
        setStatusSaving(true);
        setError(null);
        try {
            const saved = await updateProjectAha(draft.id, { status });
            setAhas((rows) => rows.map((row) => row.id === saved.id ? { ...row, status: saved.status, updated_at: saved.updated_at } : row));
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not update status.");
            setDraft((current) => (current && current.id === draft.id ? { ...current, status: previous } : current));
            if (baseline)
                syncBaseline(baseline);
        }
        finally {
            statusSavingRef.current = false;
            setStatusSaving(false);
        }
    }
    async function createFromLibrary(input) {
        if (!input.libraryIds.length || creating)
            return;
        if (!confirmDiscard())
            return;
        setCreating(true);
        setError(null);
        try {
            const created = await createProjectAhaFromLibrary(projectId, input);
            setAhas((rows) => [...rows, created]);
            setLibraryModal(null);
            commitSelection(created);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not create this AHA.");
        }
        finally {
            setCreating(false);
        }
    }
    async function onDelete() {
        if (!draft || deleting)
            return;
        const label = draft.name.trim() || "this AHA";
        if (!window.confirm(`Delete ${label}? This can't be undone.`))
            return;
        setDeleting(true);
        setError(null);
        try {
            await deleteProjectAha(draft.id);
            const index = ahas.findIndex((aha) => aha.id === draft.id);
            const remaining = ahas.filter((aha) => aha.id !== draft.id);
            setAhas(remaining);
            const next = remaining[Math.min(Math.max(index, 0), remaining.length - 1)] ?? null;
            commitSelection(next);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not delete this AHA.");
        }
        finally {
            setDeleting(false);
        }
    }
    function toggleStep(id) {
        const closing = expandedIds.includes(id);
        if (closing) {
            setDraft((current) => current
                ? { ...current, steps: current.steps.map((step) => (step.id === id ? cleanAhaStep(step) : step)) }
                : current);
            setExpandedIds((current) => current.filter((item) => item !== id));
            return;
        }
        setExpandedIds((current) => (current.includes(id) ? current : [...current, id]));
    }
    function toggleExpandAll() {
        if (!draft)
            return;
        const allOpen = draft.steps.length > 0 && draft.steps.every((step) => expandedIds.includes(step.id));
        if (allOpen) {
            setDraft({ ...draft, steps: draft.steps.map((step) => cleanAhaStep(step)) });
            setExpandedIds([]);
            return;
        }
        setExpandedIds(draft.steps.map((step) => step.id));
    }
    function patchStep(id, patch) {
        setDraft((current) => current
            ? {
                ...current,
                steps: current.steps.map((step) => (step.id === id ? { ...step, ...patch } : step)),
            }
            : current);
    }
    function removeStep(id) {
        const step = draft?.steps.find((item) => item.id === id);
        const label = step?.name.trim() || "this step";
        if (!window.confirm(`Remove "${label}"?`))
            return;
        setDraft((current) => current ? { ...current, steps: current.steps.filter((item) => item.id !== id) } : current);
        setExpandedIds((current) => current.filter((item) => item !== id));
    }
    function reorderSteps(from, to) {
        if (from === to)
            return;
        setDraft((current) => {
            if (!current)
                return current;
            const steps = [...current.steps];
            const [moved] = steps.splice(from, 1);
            if (!moved)
                return current;
            steps.splice(to, 0, moved);
            return { ...current, steps };
        });
    }
    function clearDrag() {
        setDragFrom(null);
        setDragOver(null);
    }
    function addCustomStep() {
        const step = blankAhaStep();
        setDraft((current) => {
            if (!current)
                return current;
            const steps = current.steps.map((item) => (expandedIds.includes(item.id) ? cleanAhaStep(item) : item));
            return { ...current, steps: [...steps, step] };
        });
        setExpandedIds([step.id]);
        requestAnimationFrame(() => {
            document.querySelector(`[data-step-id="${step.id}"]`)?.scrollIntoView({ block: "nearest" });
        });
    }
    function addFromLibrary(picks) {
        const incoming = picks.filter((pick) => pick.steps.length > 0);
        const steps = copyLibrarySteps(incoming.flatMap((pick) => pick.steps));
        if (!steps.length)
            return;
        const last = steps[steps.length - 1];
        setDraft((current) => {
            if (!current)
                return current;
            let equipment = current.equipment_rows;
            let people = current.competent_persons;
            const ids = [...current.library_ids];
            for (const pick of incoming) {
                equipment = mergeEquipmentRows(equipment, cloneEquipmentRows(pick.template.equipment_rows));
                people = mergeCompetentPersons(people, cloneCompetentPersons(pick.template.competent_persons));
                if (!ids.includes(pick.template.id))
                    ids.push(pick.template.id);
            }
            return {
                ...current,
                library_ids: ids,
                considerations: mergeConsiderations([
                    current.considerations,
                    ...incoming.map((pick) => pick.template.considerations),
                ]),
                equipment_rows: equipment,
                competent_persons: people,
                steps: [...current.steps, ...steps],
            };
        });
        setLibraryModal(null);
        if (!last)
            return;
        requestAnimationFrame(() => {
            document.querySelector(`[data-step-id="${last.id}"]`)?.scrollIntoView({ block: "nearest" });
        });
    }
    const activeLibrary = library.filter((item) => !item.archived);
    const preparedBy = profile.name.trim();
    const preparedByPdf = [
        preparedBy,
        settings.pdf_show.signer_title ? profile.title.trim() : "",
    ]
        .filter(Boolean)
        .join(", ");
    const readiness = draft ? ahaReadiness(draft, emergency) : null;
    const readyOk = readiness?.items.filter((item) => item.ok).length ?? 0;
    const readyTotal = readiness?.items.length ?? 0;
    const emergencyReady = emergencyComplete(emergency);
    const filename = draft ? ahaPdfFilename(project.job_number, draft.name, draft.options.standard) : "";
    const projectAddress = formatAddress({
        street: project.job_address,
        city: project.jobInfo.job_city,
        state: project.jobInfo.job_county,
        zip: project.jobInfo.job_zip,
        fallbackLine: project.job_address2,
    });
    async function onDownload() {
        if (!draft || printingRef.current)
            return;
        const check = ahaReadiness(draft, emergency, "Download");
        if (check.confirmMessage && !window.confirm(check.confirmMessage))
            return;
        printingRef.current = true;
        setPrinting(true);
        setError(null);
        try {
            await downloadAhaPdf({
                aha: draft,
                jobNumber: project.job_number,
                jobName: project.job_name,
                address: projectAddress,
                gc: project.contractor,
                preparedBy: preparedByPdf,
                filename,
                letterhead: {
                    companyName: settings.pdf_show.company_name ? settings.company_name.trim() : "",
                    companyAddress: settings.pdf_show.company_address ? settings.company_address.trim() : "",
                },
                emergency,
                siteAddress: emergency.site_address_override.trim() || projectAddress,
                standardPpe,
            });
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not build the AHA PDF.");
        }
        finally {
            printingRef.current = false;
            setPrinting(false);
        }
    }
    return (_jsxs("div", { className: "aha-page", children: [error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: "aha-header", children: [_jsxs("div", { className: "aha-job-bar", children: [ahas.length > 0 && (_jsxs("div", { className: "aha-switcher", ref: switcherRef, children: [_jsxs("button", { type: "button", className: "aha-switcher-btn", "aria-haspopup": "listbox", "aria-expanded": switcherOpen, onClick: () => setSwitcherOpen((open) => !open), children: [_jsx("span", { children: draft
                                                    ? `${ahaNumber(project.job_number, draft.seq)} · ${draft.name.trim() || "Untitled AHA"}`
                                                    : "Select an AHA" }), draft && _jsx(RacBadge, { level: overallRac(draft.steps), size: 30 })] }), switcherOpen && (_jsx("div", { className: "aha-switcher-menu", role: "listbox", "aria-label": "AHAs on this job", children: ahas.map((aha) => {
                                            const row = draft && draft.id === aha.id ? draft : aha;
                                            const selected = row.id === selectedId;
                                            return (_jsxs("button", { type: "button", role: "option", "aria-selected": selected, className: `aha-switcher-option${selected ? " aha-switcher-option--selected" : ""}`, onClick: () => {
                                                    setSwitcherOpen(false);
                                                    selectAha(aha.id);
                                                }, children: [_jsxs("span", { className: "aha-switcher-copy", children: [_jsxs("span", { children: [ahaNumber(project.job_number, row.seq), " \u00B7 ", row.name.trim() || "Untitled AHA"] }), _jsx("span", { className: "aha-mono", children: row.csi || "—" })] }), _jsx(RacBadge, { level: overallRac(row.steps), size: 30 })] }, aha.id));
                                        }) }))] })), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: loading, onClick: () => {
                                    setError(null);
                                    setLibraryModal("create");
                                }, children: "+ From library" })] }), draft && (_jsxs(_Fragment, { children: [_jsxs("section", { className: "aha-sheet-head", children: [_jsxs("div", { className: "aha-sheet-title", children: [_jsxs("p", { className: "aha-mono", children: [draft.csi || "—", " \u00B7 ", ahaScopeLabel(draft.scope)] }), editingName ? (_jsx("input", { className: "aha-name-input", autoFocus: true, value: draft.name, "aria-label": "AHA name", onChange: (event) => setDraft({ ...draft, name: event.target.value }), onBlur: () => setEditingName(false), onKeyDown: (event) => {
                                                    if (event.key === "Enter")
                                                        event.currentTarget.blur();
                                                    if (event.key === "Escape") {
                                                        setDraft({ ...draft, name: nameBeforeEdit });
                                                        setEditingName(false);
                                                    }
                                                } })) : (_jsx("button", { type: "button", className: "aha-sheet-name", onClick: () => {
                                                    setNameBeforeEdit(draft.name);
                                                    setEditingName(true);
                                                }, children: draft.name.trim() || "Untitled AHA" }))] }), _jsxs("div", { className: "aha-sheet-rac", title: "Overall RAC, highest step code", children: [_jsx(RacBadge, { level: overallRac(draft.steps), size: 36 }), _jsx("span", { className: "muted small", children: "highest step" })] }), _jsx(SegmentedControl, { "aria-label": "AHA status", options: STATUS_OPTIONS, value: draft.status, onChange: (status) => void onStatus(status) }), _jsxs("div", { className: "aha-title-actions", children: [_jsxs("span", { className: `aha-ready-pill${readyOk === readyTotal && readyTotal > 0 ? " aha-ready-pill--done" : ""}`, children: [readyOk, " of ", readyTotal, " ready"] }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: printing || saving || deleting, onClick: () => void onDownload(), children: printing ? "Generating…" : "Download PDF" }), _jsxs("button", { type: "button", className: `btn btn-primary btn-sm${isDirty ? " aha-save--dirty" : ""}`, disabled: saving || deleting, onClick: () => void persist(false), children: [saving ? "Saving…" : "Save", isDirty && _jsx("span", { className: "aha-dirty-dot", "aria-hidden": "true" }), isDirty && _jsx("span", { className: "sr-only", children: "Unsaved changes" })] }), _jsxs("details", { className: "aha-more", children: [_jsx("summary", { className: "btn btn-secondary btn-sm", "aria-label": "More actions", children: "\u00B7\u00B7\u00B7" }), _jsx("div", { className: "aha-more-menu", children: _jsx("button", { type: "button", className: "aha-more-delete", disabled: deleting || saving, onClick: () => void onDelete(), children: deleting ? "Deleting…" : "Delete AHA" }) })] })] })] }), statusSaving && _jsx("p", { className: "muted small", children: "Saving status\u2026" }), _jsx("div", { className: "aha-tabs", role: "tablist", "aria-label": "AHA sections", children: [
                                    ["hazards", "Hazards & PPE", String(draft.considerations.length) + " Yes"],
                                    ["steps", "Steps", String(draft.steps.length)],
                                    [
                                        "equipment",
                                        "Equipment",
                                        String(draft.equipment_rows.filter((row) => row.equipment.trim() || row.training.trim() || row.inspection.trim())
                                            .length),
                                    ],
                                    [
                                        "people",
                                        "Competent persons",
                                        String(draft.competent_persons.filter((row) => row.activity.trim() || row.note.trim() || row.employee.trim())
                                            .length),
                                    ],
                                    [
                                        "products",
                                        "Products / SDS",
                                        String(draft.products.filter((row) => row.product.trim() || row.manufacturer.trim()).length),
                                    ],
                                    ["notes", "Notes", ""],
                                    ["emergency", "Site & emergency", ""],
                                ].map(([id, label, badge]) => (_jsxs("button", { type: "button", role: "tab", "aria-selected": section === id, className: `aha-tab${section === id ? " aha-tab--active" : ""}`, onClick: () => setSection(id), children: [label, badge ? _jsx("span", { className: "aha-tab-badge", children: badge }) : null, id === "emergency" && !emergencyReady && _jsx("span", { className: "aha-tab-warn", "aria-hidden": "true" }), id === "emergency" && _jsx("span", { className: "aha-job-badge", children: "Job" })] }, id))) })] }))] }), _jsxs("div", { className: "aha-layout", children: [_jsx("div", { className: "aha-main stack", children: loading ? (_jsx("section", { className: "card", children: _jsx("p", { className: "muted", children: "Loading AHAs\u2026" }) })) : !draft ? (_jsx("section", { className: "card aha-empty", children: _jsx("button", { type: "button", className: "btn btn-primary", onClick: () => {
                                    setError(null);
                                    setLibraryModal("create");
                                }, children: "Create your first AHA" }) })) : (_jsxs(_Fragment, { children: [section === "hazards" && (_jsx(AhaConsiderationsCard, { selected: draft.considerations, standardPpe: standardPpe, extraPpe: draft.extra_ppe, disabled: saving, onChange: (considerations) => setDraft({ ...draft, considerations }), onExtraPpe: (extra_ppe) => setDraft({ ...draft, extra_ppe }) })), section === "steps" && (_jsxs("section", { className: "card aha-steps-card", children: [_jsxs("div", { className: "aha-steps-toolbar", children: [_jsxs("div", { children: [_jsx("h3", { children: "Steps" }), _jsxs("p", { className: "muted small", children: [draft.steps.length, " ", draft.steps.length === 1 ? "step" : "steps", " \u00B7 click a row to edit"] })] }), _jsxs("div", { className: "aha-rac-legend", children: [RAC_KEY.map((item) => (_jsxs("span", { className: "aha-legend-item", children: [_jsx("span", { className: "aha-legend-pip", style: { background: RAC_COLORS[item.level].background, color: RAC_COLORS[item.level].color }, children: item.level }), item.level === "E" ? "Extreme" : item.label] }, item.level))), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: toggleExpandAll, children: draft.steps.length > 0 && draft.steps.every((step) => expandedIds.includes(step.id))
                                                                ? "Collapse all"
                                                                : "Expand all" })] })] }), _jsx("div", { className: "aha-steps-scroll", children: draft.steps.map((step, index) => (_jsx(AhaStepRow, { step: step, index: index, open: expandedIds.includes(step.id), showEm385: draft.options.standard === "em385", dragging: dragFrom === index, dragOver: dragOver === index, onToggle: () => toggleStep(step.id), onPatch: (patch) => patchStep(step.id, patch), onRemove: () => removeStep(step.id), onDragStart: () => setDragFrom(index), onDragOver: (event) => {
                                                    event.preventDefault();
                                                    event.stopPropagation();
                                                    event.dataTransfer.dropEffect = "move";
                                                    setDragOver(index);
                                                }, onDragLeave: () => setDragOver((current) => (current === index ? null : current)), onDrop: () => {
                                                    if (dragFrom !== null && dragFrom !== index)
                                                        reorderSteps(dragFrom, index);
                                                    clearDrag();
                                                }, onDragEnd: clearDrag }, step.id))) }), _jsxs("div", { className: "aha-step-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => {
                                                        setError(null);
                                                        setLibraryModal("add");
                                                    }, children: "+ Add step from library" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: addCustomStep, children: "+ Custom step" })] })] })), section === "equipment" && (_jsx(AhaEquipmentTable, { rows: draft.equipment_rows, disabled: saving, onChange: (equipment_rows) => setDraft({ ...draft, equipment_rows }) })), section === "people" && (_jsx(AhaCompetentPersonsTable, { rows: draft.competent_persons, disabled: saving, onChange: (competent_persons) => setDraft({ ...draft, competent_persons }) })), section === "notes" && (_jsx("section", { className: "card stack", children: _jsxs("label", { className: "aha-field", children: ["Notes (field notes, review comments)", _jsx("textarea", { className: "aha-notes", rows: 4, value: draft.notes, disabled: saving, onChange: (event) => setDraft({ ...draft, notes: event.target.value }) })] }) })), section === "products" && (_jsx(AhaProductsCard, { rows: draft.products, disabled: saving, pulling: pullingProducts, onChange: (products) => setDraft({ ...draft, products }), onPull: () => {
                                        void (async () => {
                                            setPullingProducts(true);
                                            setError(null);
                                            try {
                                                const { data, error: loadError } = await supabase
                                                    .from("projects")
                                                    .select("data")
                                                    .eq("id", projectId)
                                                    .single();
                                                if (loadError)
                                                    throw new Error(loadError.message);
                                                const incoming = productsFromJob(parseProjectTradeData(data?.data));
                                                setDraft((current) => current ? { ...current, products: mergePulledProducts(current.products, incoming) } : current);
                                            }
                                            catch (err) {
                                                setError(err instanceof Error ? err.message : "Could not pull products.");
                                            }
                                            finally {
                                                setPullingProducts(false);
                                            }
                                        })();
                                    } })), section === "emergency" && (_jsx(AhaEmergencyCard, { info: emergency, projectAddress: projectAddress, disabled: saving, onChange: setEmergency, onCommit: (info) => {
                                        setEmergency(info);
                                        void (async () => {
                                            try {
                                                await saveProjectEmergency(projectId, info);
                                            }
                                            catch (err) {
                                                setError(err instanceof Error ? err.message : "Could not save emergency info.");
                                            }
                                        })();
                                    } }))] })) }), _jsxs("aside", { className: "stack aha-rail", "aria-label": "AHA actions", children: [_jsxs("section", { className: "card stack rfi-editor-rail-card", children: [_jsxs("div", { className: "row-between", children: [_jsx("h3", { children: "Ready to submit" }), _jsxs("span", { className: "muted small", children: [readyOk, " / ", readyTotal] })] }), readiness ? (_jsx("ul", { className: "rfi-readiness-list", "aria-label": "PDF readiness", children: readiness.items.map((item) => (_jsxs("li", { className: `aha-readiness-item${item.ok ? " aha-readiness-item--ok" : ""}`, children: [_jsx("span", { className: "aha-readiness-dot", "aria-hidden": "true" }), _jsx("span", { children: item.label }), !item.ok && (_jsx("button", { type: "button", className: "aha-fix", onClick: () => {
                                                        if (item.id === "steps" || item.id === "em385")
                                                            setSection("steps");
                                                        else if (item.id === "competent-names")
                                                            setSection("people");
                                                        else if (item.id === "emergency")
                                                            setSection("emergency");
                                                        else
                                                            document.getElementById("aha-signoff")?.setAttribute("open", "");
                                                        if (item.id === "foreman" || item.id === "competent") {
                                                            document.getElementById("aha-foreman")?.focus();
                                                        }
                                                    }, children: "Fix" }))] }, item.id))) })) : (_jsx("p", { className: "muted small", children: "Add an AHA to check readiness." }))] }), _jsxs("details", { id: "aha-signoff", className: "card stack rfi-editor-rail-card aha-disclosure", open: true, children: [_jsx("summary", { children: _jsx("span", { children: "Sign-off & review" }) }), draft?.options.standard === "calosha" ? (_jsxs(_Fragment, { children: [_jsxs("label", { className: "aha-field", children: ["Project manager", _jsx("input", { value: draft.project_manager, disabled: saving, onChange: (event) => setDraft({ ...draft, project_manager: event.target.value }) })] }), _jsxs("label", { className: "aha-field", children: ["Superintendent", _jsx("input", { value: draft.superintendent, disabled: saving, onChange: (event) => setDraft({ ...draft, superintendent: event.target.value }) })] }), _jsxs("label", { className: "aha-field", children: ["Foreman", _jsx("input", { id: "aha-foreman", className: draft.foreman.trim() ? undefined : "aha-input--needed", value: draft.foreman, disabled: saving, onChange: (event) => setDraft({ ...draft, foreman: event.target.value }) })] }), _jsxs("label", { className: "aha-field", children: ["JHA reviewed by", _jsx("input", { value: draft.reviewed_by, disabled: saving, onChange: (event) => setDraft({ ...draft, reviewed_by: event.target.value }) })] })] })) : (_jsxs("label", { className: "aha-field", children: ["Competent person / foreman", _jsx("input", { id: "aha-foreman", value: draft?.competent_person ?? "", disabled: !draft || saving, onChange: (event) => draft && setDraft({ ...draft, competent_person: event.target.value }) })] })), _jsxs("div", { className: "aha-readonly-list", children: [_jsxs("div", { className: "aha-readonly-row", children: [_jsx("span", { children: "Prepared by" }), _jsx("span", { children: preparedBy })] }), draft && (_jsx(AhaReviewLog, { entries: draft.review_log, profileName: preparedBy, disabled: saving, onChange: (review_log) => setDraft({ ...draft, review_log }) }, draft.id)), draft?.options.standard !== "calosha" && (_jsxs(_Fragment, { children: [_jsxs("div", { className: "aha-readonly-row", children: [_jsx("span", { children: "SSHO review" }), _jsx("span", { className: "muted", children: "Pending" })] }), _jsxs("div", { className: "aha-readonly-row", children: [_jsx("span", { children: "QA reviewed by" }), _jsx("span", { className: "muted", children: "Pending" })] })] }))] })] }), _jsxs("details", { className: "card stack rfi-editor-rail-card aha-disclosure", children: [_jsxs("summary", { children: [_jsx("span", { children: "PDF options" }), _jsx("span", { className: "muted small", children: draft?.options.standard === "em385" ? "EM 385-1-1" : "Cal/OSHA" })] }), draft && (_jsx(SegmentedControl, { "aria-label": "Safety standard", options: STANDARD_OPTIONS, value: draft.options.standard, onChange: (standard) => setDraft({ ...draft, options: { ...draft.options, standard } }) })), _jsxs("div", { className: "stack aha-pdf-switches", children: [_jsx(FlagSwitch, { label: "Include RAC matrix & key", tone: "accent", checked: draft?.options.matrix ?? true, disabled: !draft || saving, onChange: (matrix) => draft && setDraft({ ...draft, options: { ...draft.options, matrix } }) }), _jsx(FlagSwitch, { label: "Show regulation references", tone: "accent", checked: draft?.options.show_refs ?? false, disabled: !draft || saving, onChange: (show_refs) => draft && setDraft({ ...draft, options: { ...draft.options, show_refs } }) }), draft?.options.standard === "calosha" && (_jsx(FlagSwitch, { label: "Include JHA modified and reviewed", tone: "accent", checked: draft.options.reviewLog, disabled: saving, onChange: (reviewLog) => setDraft({ ...draft, options: { ...draft.options, reviewLog } }) }))] }), draft && (_jsxs("p", { className: "aha-will-save", children: [_jsx("span", { className: "muted small", children: "Will save as" }), _jsx("span", { className: "aha-mono", children: filename })] }))] })] })] }), libraryModal && (_jsx(AhaLibraryModal, { mode: libraryModal, library: activeLibrary, ahaName: draft?.name ?? "", busy: creating, error: error, onClose: () => {
                    if (!creating)
                        setLibraryModal(null);
                }, onCreate: (input) => void createFromLibrary(input), onAdd: addFromLibrary }))] }));
}
