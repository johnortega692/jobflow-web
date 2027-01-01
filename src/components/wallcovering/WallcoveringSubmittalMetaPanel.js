import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { DateInput } from "../DateInput";
import { LockedSubmittalNote } from "../submittals/LockedSubmittalNote";
import { RevisionNoteField } from "../submittals/RevisionNoteField";
import { SpecSectionsChipField } from "../submittals/SpecSectionsChipField";
import { SubmittalIssueStatusPill } from "../submittals/SubmittalIssueStatusPill";
import { addWcSpecSection, MAX_PAINT_SPEC_SECTIONS, removeWcSpecSection, WALLCOVERING_SUBMITTAL_TYPES, } from "../../types/tradeDocuments";
function formatSubmittalIdentity(submittalNumber, revisionNumber) {
    const number = `Submittal #${String(submittalNumber).padStart(3, "0")}`;
    return revisionNumber > 0 ? `${number} · Rev ${revisionNumber}` : number;
}
export function WallcoveringSubmittalMetaPanel({ draft, draftLocked, onSubmittalNumberChange, onIssueStatusChange, onDateChange, onTypeChange, onSubjectChange, onSpecSectionsChange, onRevisionNoteChange, onCreateNextRevision, }) {
    return (_jsxs("section", { className: "card stack paint-submittal-meta-card", children: [_jsxs("div", { className: "paint-submittal-meta-strip", children: [_jsxs("div", { className: "paint-submittal-meta-strip-bar", children: [_jsxs("div", { className: "paint-submittal-meta-strip-main", children: [draftLocked ? (_jsx("p", { className: "paint-submittal-meta-identity", children: formatSubmittalIdentity(draft.submittal_number, draft.revision_number) })) : (_jsxs("div", { className: "paint-submittal-meta-identity paint-submittal-meta-identity--edit", children: [_jsxs("label", { className: "paint-submittal-meta-num-label", children: [_jsx("span", { className: "sr-only", children: "Submittal number" }), _jsx("span", { className: "paint-submittal-meta-num-prefix", children: "Submittal #" }), _jsx("input", { type: "number", min: 1, className: "paint-submittal-meta-num-input", value: draft.submittal_number, onChange: (e) => onSubmittalNumberChange(Number(e.target.value) || 1) })] }), draft.revision_number > 0 ? (_jsxs("span", { className: "paint-submittal-meta-rev-label", children: ["\u00B7 Rev ", draft.revision_number] })) : null] })), _jsx(SubmittalIssueStatusPill, { value: draft.issue_status, showLock: draftLocked, onChange: onIssueStatusChange }), _jsxs("label", { className: "paint-submittal-meta-date-wrap", children: [_jsx("span", { className: "sr-only", children: "Date" }), _jsx(DateInput, { className: "paint-submittal-meta-date", value: draft.date, onChange: onDateChange })] })] }), draftLocked && onCreateNextRevision && (_jsxs("button", { type: "button", className: "btn btn-secondary btn-small paint-submittal-meta-revision-btn", onClick: onCreateNextRevision, children: [_jsx("span", { className: "paint-submittal-meta-revision-icon", "aria-hidden": "true", children: "\u2387" }), "Create next revision"] }))] }), draftLocked ? (_jsx(LockedSubmittalNote, { status: draft.issue_status, onCreateNextRevision: onCreateNextRevision })) : null] }), _jsxs("div", { className: "paint-submittal-meta-fields-row paint-submittal-meta-type-subject-row", children: [_jsxs("label", { children: ["Type", _jsx("select", { value: draft.submittal_type, onChange: (e) => onTypeChange(e.target.value), children: WALLCOVERING_SUBMITTAL_TYPES.map((t) => (_jsx("option", { value: t.id, children: t.label }, t.id))) })] }), _jsxs("label", { className: "paint-submittal-meta-subject-field", children: ["Subject", _jsx("input", { value: draft.subject, onChange: (e) => onSubjectChange(e.target.value) })] })] }), _jsx(SpecSectionsChipField, { selected: draft.spec_sections ?? [], disabled: draftLocked, maxSections: MAX_PAINT_SPEC_SECTIONS, onAdd: (section) => onSpecSectionsChange((d) => addWcSpecSection(d, section)), onRemove: (index) => onSpecSectionsChange((d) => {
                    const first = removeWcSpecSection(d, index);
                    if (first.ok)
                        return first.draft;
                    if (!window.confirm(first.message))
                        return d;
                    const second = removeWcSpecSection(d, index, { confirmed: true });
                    return second.ok ? second.draft : d;
                }) }), _jsx(RevisionNoteField, { revisionNumber: draft.revision_number, submittalType: draft.submittal_type, value: draft.revision_note ?? "", onChange: onRevisionNoteChange })] }));
}
