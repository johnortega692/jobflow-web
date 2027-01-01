import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from "react";
import { appendBucketsUnique, bucketLabel, bucketMetrics, bucketSnapshot, costCodeRecordKey, costCodesForTemplate, costClassOptionsForCode, deleteBucketIndices, fmtCell, formatCostCode, formatCostCodeRecord, makeBucketFromCode, parseCostClassChoices, resolveCostClass, savedTemplateNames, } from "../../lib/budgetMakerCore";
import { saveBudgetLibrary } from "../../lib/budgetLibrary";
import { TEMPLATE_OPTIONS, } from "../../types/budgetMaker";
function classLabelForValue(library, costClass) {
    for (const rec of library.cost_classes) {
        if (String(rec.cost_class) === costClass) {
            const gl = rec.gl_acct ? `${rec.gl_acct} / ${rec.cost_class}` : rec.cost_class;
            return `${gl} – ${rec.description}`;
        }
    }
    return costClass;
}
function findCodeKeyForBucket(library, bucket, options) {
    if (!bucket)
        return options[0] ? costCodeRecordKey(options[0]) : "";
    const exact = library.cost_codes.find((c) => fmtCell(c.cost_code) === fmtCell(bucket.cost_code) &&
        fmtCell(c.cost_class) === fmtCell(bucket.cost_class)) ??
        library.cost_codes.find((c) => fmtCell(c.cost_code) === fmtCell(bucket.cost_code));
    if (!exact)
        return options[0] ? costCodeRecordKey(options[0]) : "";
    const key = costCodeRecordKey(exact);
    return options.some((c) => costCodeRecordKey(c) === key) ? key : costCodeRecordKey(options[0] ?? exact);
}
function BudgetBucketEditor({ library, bucket, existingBuckets = [], onSave, onCancel, }) {
    const initialTemplate = bucket?.template_type ?? null;
    const initialLabel = TEMPLATE_OPTIONS.find((o) => o.key === initialTemplate)?.label ?? "Custom";
    const [templateLabel, setTemplateLabel] = useState(initialLabel);
    const templateType = TEMPLATE_OPTIONS.find((o) => o.label === templateLabel)?.key ?? null;
    const codeOptions = costCodesForTemplate(library, templateType);
    const [codeKey, setCodeKey] = useState(() => findCodeKeyForBucket(library, bucket, codeOptions));
    const codeRec = codeOptions.find((c) => costCodeRecordKey(c) === codeKey) ?? codeOptions[0];
    const classOptions = costClassOptionsForCode(library, codeRec, templateType);
    const defaultClass = codeRec ? resolveCostClass(codeRec, templateType) : bucket?.cost_class ?? "";
    const [costClass, setCostClass] = useState(bucket?.cost_class ?? defaultClass);
    const classLocked = Boolean(codeRec && /^\d+$/.test(fmtCell(codeRec.cost_class)));
    function pickClassForCode(rec, nextTemplateType) {
        const explicit = fmtCell(rec.cost_class);
        if (/^\d+$/.test(explicit))
            return explicit;
        const options = costClassOptionsForCode(library, rec, nextTemplateType);
        const resolved = resolveCostClass(rec, nextTemplateType);
        const used = new Set(existingBuckets
            .filter((b) => fmtCell(b.cost_code) === fmtCell(rec.cost_code))
            .map((b) => fmtCell(b.cost_class)));
        const unused = options.find((c) => !used.has(fmtCell(c.cost_class)));
        if (unused)
            return String(unused.cost_class);
        if (options.some((c) => String(c.cost_class) === resolved))
            return resolved;
        return String(options[0]?.cost_class ?? resolved);
    }
    function syncClassFromSelection(nextKey, nextTemplateType) {
        const rec = costCodesForTemplate(library, nextTemplateType).find((c) => costCodeRecordKey(c) === nextKey);
        if (!rec)
            return;
        setCostClass(pickClassForCode(rec, nextTemplateType));
    }
    function onTemplateChange(label) {
        setTemplateLabel(label);
        const nextType = TEMPLATE_OPTIONS.find((o) => o.label === label)?.key ?? null;
        const nextCodes = costCodesForTemplate(library, nextType);
        const keep = nextCodes.find((c) => costCodeRecordKey(c) === codeKey);
        const nextRec = keep ?? nextCodes[0];
        if (nextRec) {
            const nextKey = costCodeRecordKey(nextRec);
            setCodeKey(nextKey);
            setCostClass(pickClassForCode(nextRec, nextType));
        }
    }
    function onCodeKeyChange(nextKey) {
        setCodeKey(nextKey);
        syncClassFromSelection(nextKey, templateType);
    }
    function submit() {
        if (!codeRec)
            return;
        const b = makeBucketFromCode(codeRec, templateType);
        b.cost_class = costClass;
        if (bucket?.notes)
            b.notes = bucket.notes;
        onSave(b);
    }
    if (!library.cost_codes.length || !library.cost_classes.length) {
        return (_jsxs("div", { className: "banner banner-error", children: ["Add cost codes and cost classes in Settings first.", _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: onCancel, children: "Close" })] }));
    }
    return (_jsxs("div", { className: "card stack budget-bucket-editor", children: [_jsxs("label", { children: ["Template", _jsx("select", { value: templateLabel, onChange: (e) => onTemplateChange(e.target.value), children: TEMPLATE_OPTIONS.map((o) => (_jsx("option", { value: o.label, children: o.label }, o.label))) })] }), _jsxs("label", { children: ["Cost code", _jsx("select", { value: codeKey, onChange: (e) => onCodeKeyChange(e.target.value), children: codeOptions.map((c) => {
                            const key = costCodeRecordKey(c);
                            return (_jsx("option", { value: key, children: formatCostCodeRecord(c) }, key));
                        }) })] }), _jsxs("label", { children: ["Cost class", _jsx("select", { value: costClass, disabled: classLocked, onChange: (e) => setCostClass(e.target.value), children: classOptions.map((c, i) => (_jsx("option", { value: c.cost_class, children: classLabelForValue(library, String(c.cost_class)) }, `${c.cost_class}-${c.gl_acct}-${i}`))) })] }), codeRec && parseCostClassChoices(codeRec.cost_class)?.length ? (_jsxs("p", { className: "muted small", children: ["This code allows more than one class \u2014 pick ", _jsx("strong", { children: "4" }), " (owned) or ", _jsx("strong", { children: "5" }), " (rented). The same cost code can appear twice with different classes."] })) : classLocked ? (_jsxs("p", { className: "muted small", children: ["Class ", _jsx("strong", { children: costClass }), " comes from this cost code row in your library."] })) : null, _jsxs("div", { className: "row-gap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onCancel, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-primary", onClick: submit, children: "OK" })] })] }));
}
export function BudgetBucketsPanel({ userId, library, draft, onChange, onLibraryChange, onError, canEditCatalog = false, }) {
    const [templatePick, setTemplatePick] = useState(library.default_bucket_template || "");
    const [editingIdx, setEditingIdx] = useState(null);
    const [adding, setAdding] = useState(false);
    const [selected, setSelected] = useState(new Set());
    const templates = library.bucket_templates;
    const names = savedTemplateNames(library);
    function reportError(message) {
        onError(message);
    }
    function loadTemplate(name, mode) {
        if (mode === "cancel")
            return;
        const tpl = templates.find((t) => t.name === name);
        if (!tpl?.buckets?.length) {
            reportError(`Template "${name}" not found or empty.`);
            return;
        }
        const snapshot = tpl.buckets.map(bucketSnapshot);
        if (mode === "replace") {
            onChange({
                buckets: snapshot,
                loaded_template_name: name,
                lines: draft.lines.map((l) => ({ ...l, Bucket: "" })),
            });
        }
        else {
            const { buckets, added } = appendBucketsUnique(draft.buckets, snapshot);
            onChange({ buckets, loaded_template_name: name });
            if (!added)
                reportError("All bucket rows from template already exist.");
        }
        reportError(null);
    }
    function onLoadTemplate() {
        if (!templatePick)
            return;
        if (draft.buckets.length) {
            const choice = window.prompt(`Load "${templatePick}"?\nType R to replace buckets, A to append, or Cancel.`, "R");
            if (!choice || choice.toUpperCase() === "C")
                return;
            loadTemplate(templatePick, choice.toUpperCase().startsWith("A") ? "append" : "replace");
        }
        else {
            loadTemplate(templatePick, "replace");
        }
    }
    async function saveCurrentTemplate() {
        if (!draft.buckets.length) {
            reportError("Add bucket rows first.");
            return;
        }
        const name = window.prompt("Template name:");
        if (!name?.trim())
            return;
        const snapshot = draft.buckets.map(bucketSnapshot);
        const existing = templates.findIndex((t) => t.name === name.trim());
        const nextTemplates = [...templates];
        const entry = { name: name.trim(), buckets: snapshot };
        if (existing >= 0) {
            if (!window.confirm(`Replace existing template "${name.trim()}"?`))
                return;
            nextTemplates[existing] = entry;
        }
        else {
            nextTemplates.push(entry);
        }
        const nextLib = {
            ...library,
            bucket_templates: nextTemplates,
            default_bucket_template: library.default_bucket_template || name.trim(),
        };
        const err = await saveBudgetLibrary(userId, nextLib);
        if (err) {
            reportError(err);
            return;
        }
        onLibraryChange(nextLib);
        setTemplatePick(name.trim());
    }
    async function deleteTemplate() {
        if (!templatePick)
            return;
        if (!window.confirm(`Delete template "${templatePick}"?`))
            return;
        const nextLib = {
            ...library,
            bucket_templates: templates.filter((t) => t.name !== templatePick),
            default_bucket_template: library.default_bucket_template === templatePick ? "" : library.default_bucket_template,
        };
        const err = await saveBudgetLibrary(userId, nextLib);
        if (err) {
            reportError(err);
            return;
        }
        onLibraryChange(nextLib);
        setTemplatePick("");
    }
    async function setDefaultTemplate() {
        if (!templatePick)
            return;
        const nextLib = { ...library, default_bucket_template: templatePick };
        const err = await saveBudgetLibrary(userId, nextLib);
        if (err) {
            reportError(err);
            return;
        }
        onLibraryChange(nextLib);
        if (!draft.buckets.length) {
            loadTemplate(templatePick, "replace");
        }
        reportError(null);
    }
    async function clearDefaultTemplate() {
        if (!library.default_bucket_template)
            return;
        const nextLib = { ...library, default_bucket_template: "" };
        const err = await saveBudgetLibrary(userId, nextLib);
        if (err)
            reportError(err);
        else
            onLibraryChange(nextLib);
    }
    function deleteSelected() {
        const indices = [...selected];
        if (!indices.length)
            return;
        if (!window.confirm(`Delete ${indices.length} bucket row(s)?`))
            return;
        const { buckets, lines } = deleteBucketIndices(draft.buckets, draft.lines, indices);
        onChange({ buckets, lines });
        setSelected(new Set());
    }
    const budgetTotal = draft.buckets.reduce((s, _, i) => s + bucketMetrics(i, draft.lines).amount, 0);
    return (_jsxs("div", { className: "stack budget-settings-panel", children: [_jsxs("div", { className: "row-gap wrap", children: [_jsxs("label", { className: "budget-inline-label", children: ["Template", _jsxs("select", { value: templatePick, onChange: (e) => setTemplatePick(e.target.value), children: [_jsx("option", { value: "", children: "-- Select --" }), names.map((n) => (_jsx("option", { value: n, children: n }, n)))] })] }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: onLoadTemplate, children: "Load" }), canEditCatalog && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => void saveCurrentTemplate(), children: "Save current\u2026" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => void deleteTemplate(), children: "Delete saved" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => void setDefaultTemplate(), children: "Set as default" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => void clearDefaultTemplate(), children: "Clear default" })] })), library.default_bucket_template && (_jsxs("span", { className: "muted small", children: ["Default at startup: ", library.default_bucket_template] }))] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setAdding(true), children: "Add bucket row\u2026" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: selected.size !== 1, onClick: () => setEditingIdx([...selected][0]), children: "Edit selected" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !selected.size, onClick: deleteSelected, children: "Delete selected" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => {
                            if (window.confirm("Remove all bucket rows?")) {
                                onChange({ buckets: [], lines: draft.lines.map((l) => ({ ...l, Bucket: "" })), loaded_template_name: "" });
                            }
                        }, children: "Clear all" })] }), (adding || editingIdx != null) && (_jsx(BudgetBucketEditor, { library: library, bucket: editingIdx != null ? draft.buckets[editingIdx] : undefined, existingBuckets: editingIdx != null ? draft.buckets.filter((_, i) => i !== editingIdx) : draft.buckets, onCancel: () => {
                    setAdding(false);
                    setEditingIdx(null);
                }, onSave: (b) => {
                    if (editingIdx != null) {
                        const buckets = draft.buckets.map((row, i) => (i === editingIdx ? b : row));
                        onChange({ buckets });
                        setEditingIdx(null);
                    }
                    else {
                        const { buckets, added } = appendBucketsUnique(draft.buckets, [b]);
                        if (!added) {
                            reportError(`A bucket with cost code ${formatCostCode(b.cost_code, library, b.cost_class)} and class ${b.cost_class} already exists. Change the class (e.g. 5 for rented equipment) or edit the existing row.`);
                        }
                        else
                            onChange({ buckets });
                        setAdding(false);
                    }
                } })), _jsx("div", { className: "table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "budget-table-select", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", {}), _jsx("th", { children: "Bucket" }), _jsx("th", { children: "Template" }), _jsx("th", { children: "Cost code" }), _jsx("th", { children: "Class" }), _jsx("th", { children: "Lines" }), _jsx("th", { children: "Hours" }), _jsx("th", { children: "Amount" }), _jsx("th", { children: "%" })] }) }), _jsx("tbody", { children: draft.buckets.map((bucket, i) => {
                                const m = bucketMetrics(i, draft.lines);
                                if (draft.hide_zero_amounts && m.amount === 0)
                                    return null;
                                const pct = budgetTotal > 0 ? `${((m.amount / budgetTotal) * 100).toFixed(1)}%` : "0%";
                                return (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { type: "checkbox", checked: selected.has(i), onChange: (e) => {
                                                    const next = new Set(selected);
                                                    if (e.target.checked)
                                                        next.add(i);
                                                    else
                                                        next.delete(i);
                                                    setSelected(next);
                                                } }) }), _jsx("td", { children: bucketLabel(bucket, i, library) }), _jsx("td", { children: bucket.template_type ?? "" }), _jsx("td", { children: formatCostCode(bucket.cost_code, library, bucket.cost_class) }), _jsx("td", { children: bucket.cost_class }), _jsx("td", { children: m.lines }), _jsx("td", { children: m.hours ? m.hours.toFixed(1) : "" }), _jsxs("td", { children: ["$", m.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })] }), _jsx("td", { children: pct })] }, i));
                            }) })] }) })] }));
}
export { BudgetBucketEditor };
