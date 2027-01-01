import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { addProjectNote, localIsoDate, shiftIsoDate } from "../../lib/projectNotes";
import { CorFlagCheckbox } from "../notes/CorFlagCheckbox";
import { JobSearchCombo } from "./JobSearchCombo";
const SOV_FOLLOW_UP = "SOV FOLLOW UP";
export function QuickNoteModal({ projects, onClose }) {
    const [projectId, setProjectId] = useState("");
    const [body, setBody] = useState("");
    const [followUp, setFollowUp] = useState(false);
    const [flag, setFlag] = useState(false);
    const [cor, setCor] = useState(false);
    const [datePick, setDatePick] = useState(null);
    const [customDate, setCustomDate] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const noteRef = useRef(null);
    const customDateRef = useRef(null);
    const jobInputId = useId();
    const today = localIsoDate();
    const scheduled = followUp || flag;
    useEffect(() => {
        function onKey(event) {
            if (event.key === "Escape" && !saving)
                onClose();
        }
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose, saving]);
    useEffect(() => {
        if (datePick === "custom")
            customDateRef.current?.focus();
    }, [datePick]);
    function resolvedDate() {
        if (!scheduled || !datePick)
            return null;
        if (datePick === "tomorrow")
            return shiftIsoDate(today, 1);
        if (datePick === "plus3")
            return shiftIsoDate(today, 3);
        if (datePick === "nextWeek")
            return shiftIsoDate(today, 7);
        return customDate.trim() || null;
    }
    function chooseDate(pick) {
        setDatePick((current) => (current === pick ? null : pick));
    }
    function toggleFollowUp() {
        setFollowUp((current) => {
            if (current)
                setFlag(false);
            return !current;
        });
    }
    function toggleFlag() {
        setFlag((current) => {
            const next = !current;
            if (next)
                setFollowUp(true);
            return next;
        });
    }
    function applySovFollowUp() {
        setBody((current) => {
            const lines = current.split(/\n/).map((line) => line.trim());
            if (lines.some((line) => line === SOV_FOLLOW_UP))
                return current;
            const trimmed = current.replace(/\s+$/, "");
            return trimmed ? `${trimmed}\n${SOV_FOLLOW_UP}` : SOV_FOLLOW_UP;
        });
        setFollowUp(true);
        setDatePick("nextWeek");
    }
    async function onSubmit(event) {
        event.preventDefault();
        if (saving || !projectId || !body.trim())
            return;
        const type = flag ? "flag" : followUp ? "follow_up" : "note";
        setSaving(true);
        setError(null);
        try {
            await addProjectNote(projectId, {
                body,
                type,
                followUpDate: type === "note" ? null : resolvedDate(),
                cor,
            });
            onClose();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not save the note.");
            setSaving(false);
        }
    }
    return createPortal(_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: () => !saving && onClose(), children: _jsxs("form", { className: "modal card stack quick-note-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "quick-note-title", onClick: (event) => event.stopPropagation(), onSubmit: (event) => void onSubmit(event), children: [_jsx("h3", { id: "quick-note-title", children: "Quick note" }), error ? (_jsx("div", { className: "banner banner-error", role: "alert", children: error })) : null, _jsxs("div", { className: "quick-note-job", children: [_jsx("label", { htmlFor: jobInputId, children: "Job" }), _jsx(JobSearchCombo, { id: jobInputId, projects: projects, value: projectId, onChange: setProjectId, onPicked: () => noteRef.current?.focus(), disabled: saving, autoFocus: true })] }), _jsxs("label", { children: ["Note", _jsx("textarea", { ref: noteRef, value: body, onChange: (event) => setBody(event.target.value), onKeyDown: (event) => {
                                if (event.key === "Enter" && (event.ctrlKey || event.metaKey))
                                    void onSubmit(event);
                            }, rows: 4, placeholder: "Type the note\u2026", disabled: saving })] }), _jsxs("div", { className: "quick-note-toggles", role: "group", "aria-label": "Follow-up, flag, COR, and SOV", children: [_jsx("button", { type: "button", className: `filter-chip${followUp ? " filter-chip--active" : ""}`, "aria-pressed": followUp, disabled: saving, onClick: toggleFollowUp, children: "Follow-up" }), _jsx("button", { type: "button", className: `filter-chip quick-note-flag${flag ? " quick-note-flag--on" : ""}`, "aria-pressed": flag, disabled: saving, title: "Marks the job as having a problem", onClick: toggleFlag, children: "\u2691 Flag" }), _jsx(CorFlagCheckbox, { on: cor, disabled: saving, onToggle: () => setCor((current) => !current) }), _jsx("button", { type: "button", className: "filter-chip", disabled: saving, onClick: applySovFollowUp, children: "SOV" })] }), scheduled ? (_jsxs("div", { className: "quick-note-dates", role: "group", "aria-label": "Follow-up date", children: [_jsx("button", { type: "button", className: `filter-chip${datePick === "tomorrow" ? " filter-chip--active" : ""}`, "aria-pressed": datePick === "tomorrow", disabled: saving, onClick: () => chooseDate("tomorrow"), children: "Tomorrow" }), _jsx("button", { type: "button", className: `filter-chip${datePick === "plus3" ? " filter-chip--active" : ""}`, "aria-pressed": datePick === "plus3", disabled: saving, onClick: () => chooseDate("plus3"), children: "+3 days" }), _jsx("button", { type: "button", className: `filter-chip${datePick === "nextWeek" ? " filter-chip--active" : ""}`, "aria-pressed": datePick === "nextWeek", disabled: saving, onClick: () => chooseDate("nextWeek"), children: "Next week" }), _jsx("button", { type: "button", className: `filter-chip${datePick === "custom" ? " filter-chip--active" : ""}`, "aria-pressed": datePick === "custom", disabled: saving, onClick: () => chooseDate("custom"), children: "Custom" }), datePick === "custom" ? (_jsx("input", { ref: customDateRef, className: "quick-note-custom-date", type: "date", value: customDate, "aria-label": "Custom follow-up date", disabled: saving, onChange: (event) => setCustomDate(event.target.value) })) : null] })) : null, _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving || !projectId || !body.trim(), children: saving ? "Saving…" : "Save note" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, disabled: saving, children: "Cancel" })] })] }) }), document.body);
}
