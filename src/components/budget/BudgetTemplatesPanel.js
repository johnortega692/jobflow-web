import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { appendBucketsUnique, bucketLabel, bucketSnapshot, formatCostCode, savedTemplateNames, } from "../../lib/budgetMakerCore";
import { BudgetBucketEditor } from "./BudgetBucketsModal";
function emptyTemplate(name) {
    return { name, buckets: [] };
}
/** Company saved bucket templates with inline edit. */
export function BudgetTemplatesPanel({ library, onLibraryChange, onError, readOnly = false }) {
    const names = savedTemplateNames(library);
    const [selected, setSelected] = useState(library.default_bucket_template || names[0] || "");
    const [nameDraft, setNameDraft] = useState(selected);
    const [buckets, setBuckets] = useState([]);
    const [editingIdx, setEditingIdx] = useState(null);
    const [adding, setAdding] = useState(false);
    const [selectedRows, setSelectedRows] = useState(new Set());
    useEffect(() => {
        if (!selected) {
            setNameDraft("");
            setBuckets([]);
            return;
        }
        const tpl = library.bucket_templates.find((t) => t.name === selected);
        setNameDraft(tpl?.name ?? selected);
        setBuckets((tpl?.buckets ?? []).map(bucketSnapshot));
        setEditingIdx(null);
        setAdding(false);
        setSelectedRows(new Set());
    }, [selected, library.bucket_templates]);
    function commitTemplate(nextName, nextBuckets) {
        const trimmed = nextName.trim();
        if (!trimmed) {
            onError("Template name is required.");
            return false;
        }
        const nameTaken = library.bucket_templates.some((t) => t.name === trimmed && t.name !== selected);
        if (nameTaken) {
            onError(`A template named "${trimmed}" already exists.`);
            return false;
        }
        const entry = {
            name: trimmed,
            buckets: nextBuckets.map(bucketSnapshot),
        };
        let nextTemplates = [...library.bucket_templates];
        if (selected) {
            const idx = nextTemplates.findIndex((t) => t.name === selected);
            if (idx >= 0)
                nextTemplates[idx] = entry;
            else
                nextTemplates.push(entry);
        }
        else {
            nextTemplates.push(entry);
        }
        const nextDefault = library.default_bucket_template === selected ? trimmed : library.default_bucket_template;
        onLibraryChange({
            ...library,
            bucket_templates: nextTemplates,
            default_bucket_template: nextDefault,
        });
        setSelected(trimmed);
        onError(null);
        return true;
    }
    function applyBuckets(nextBuckets) {
        setBuckets(nextBuckets);
        if (!selected && !nameDraft.trim()) {
            onError("Name the template first, then add buckets.");
            return;
        }
        const name = nameDraft.trim() || selected;
        if (!name)
            return;
        commitTemplate(name, nextBuckets);
    }
    function saveName() {
        if (readOnly)
            return;
        if (!selected && !nameDraft.trim()) {
            onError("Enter a template name.");
            return;
        }
        commitTemplate(nameDraft, buckets);
    }
    function createNew() {
        if (readOnly)
            return;
        const base = "New template";
        let name = base;
        let n = 2;
        while (library.bucket_templates.some((t) => t.name === name)) {
            name = `${base} ${n++}`;
        }
        onLibraryChange({
            ...library,
            bucket_templates: [...library.bucket_templates, emptyTemplate(name)],
        });
        setSelected(name);
        onError(null);
    }
    function deleteSelected() {
        if (readOnly || !selected)
            return;
        if (!window.confirm(`Delete template "${selected}"?`))
            return;
        onLibraryChange({
            ...library,
            bucket_templates: library.bucket_templates.filter((t) => t.name !== selected),
            default_bucket_template: library.default_bucket_template === selected ? "" : library.default_bucket_template,
        });
        setSelected("");
        onError(null);
    }
    function setAsDefault() {
        if (readOnly || !selected)
            return;
        onLibraryChange({ ...library, default_bucket_template: selected });
        onError(null);
    }
    function clearDefault() {
        if (readOnly || !library.default_bucket_template)
            return;
        onLibraryChange({ ...library, default_bucket_template: "" });
        onError(null);
    }
    function deleteSelectedBuckets() {
        const indices = [...selectedRows].sort((a, b) => b - a);
        if (!indices.length)
            return;
        if (!window.confirm(`Remove ${indices.length} bucket row(s) from this template?`))
            return;
        const next = buckets.filter((_, i) => !selectedRows.has(i));
        setSelectedRows(new Set());
        applyBuckets(next);
    }
    return (_jsxs("div", { className: "stack budget-settings-panel", children: [_jsxs("p", { className: "muted small", children: ["Edit company templates here. Changes apply after you click ", _jsx("strong", { children: "Save budget catalog" }), ". Jobs can still load a template from Budget \u2192 Buckets\u2026"] }), _jsxs("div", { className: "row-gap wrap", children: [_jsxs("label", { className: "budget-inline-label", children: ["Template", _jsxs("select", { value: selected, onChange: (e) => setSelected(e.target.value), disabled: !names.length && !selected, children: [_jsx("option", { value: "", children: names.length ? "— Select —" : "No saved templates" }), names.map((n) => (_jsxs("option", { value: n, children: [n, n === library.default_bucket_template ? " (default)" : ""] }, n)))] })] }), !readOnly && (_jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: createNew, children: "New template" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !selected, onClick: setAsDefault, children: "Set as default" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !library.default_bucket_template, onClick: clearDefault, children: "Clear default" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !selected, onClick: deleteSelected, children: "Delete template" })] })), library.default_bucket_template && (_jsxs("span", { className: "muted small", children: ["Default at startup: ", library.default_bucket_template] }))] }), (selected || !readOnly) && (_jsxs("div", { className: "card stack", children: [_jsxs("div", { className: "row-gap wrap", children: [_jsxs("label", { className: "budget-inline-label", children: ["Name", _jsx("input", { value: nameDraft, disabled: readOnly, onChange: (e) => setNameDraft(e.target.value), onBlur: () => {
                                            if (!readOnly && selected && nameDraft.trim() && nameDraft.trim() !== selected) {
                                                saveName();
                                            }
                                        }, placeholder: "Template name" })] }), !readOnly && (_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: !nameDraft.trim(), onClick: saveName, children: "Rename / apply name" }))] }), !readOnly && (_jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: !selected && !nameDraft.trim(), onClick: () => {
                                    if (!selected && nameDraft.trim()) {
                                        if (!commitTemplate(nameDraft, buckets))
                                            return;
                                    }
                                    setAdding(true);
                                }, children: "Add bucket\u2026" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: selectedRows.size !== 1, onClick: () => setEditingIdx([...selectedRows][0] ?? null), children: "Edit selected" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !selectedRows.size, onClick: deleteSelectedBuckets, children: "Remove selected" })] })), (adding || editingIdx != null) && !readOnly && (_jsx(BudgetBucketEditor, { library: library, bucket: editingIdx != null ? buckets[editingIdx] : undefined, existingBuckets: editingIdx != null ? buckets.filter((_, i) => i !== editingIdx) : buckets, onCancel: () => {
                            setAdding(false);
                            setEditingIdx(null);
                        }, onSave: (b) => {
                            if (editingIdx != null) {
                                const next = buckets.map((row, i) => (i === editingIdx ? b : row));
                                setEditingIdx(null);
                                applyBuckets(next);
                            }
                            else {
                                const { buckets: next, added } = appendBucketsUnique(buckets, [b]);
                                if (!added) {
                                    onError(`A bucket with cost code ${formatCostCode(b.cost_code, library, b.cost_class)} and class ${b.cost_class} already exists.`);
                                }
                                else {
                                    setAdding(false);
                                    applyBuckets(next);
                                }
                            }
                        } })), _jsx("div", { className: "table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "budget-table-select", children: [_jsx("thead", { children: _jsxs("tr", { children: [!readOnly && _jsx("th", {}), _jsx("th", { children: "Bucket" }), _jsx("th", { children: "Type" }), _jsx("th", { children: "Cost code" }), _jsx("th", { children: "Class" })] }) }), _jsxs("tbody", { children: [!buckets.length && (_jsx("tr", { children: _jsx("td", { colSpan: readOnly ? 4 : 5, className: "muted", children: selected ? "No buckets in this template." : "Select or create a template." }) })), buckets.map((bucket, i) => (_jsxs("tr", { children: [!readOnly && (_jsx("td", { children: _jsx("input", { type: "checkbox", checked: selectedRows.has(i), onChange: (e) => {
                                                            const next = new Set(selectedRows);
                                                            if (e.target.checked)
                                                                next.add(i);
                                                            else
                                                                next.delete(i);
                                                            setSelectedRows(next);
                                                        } }) })), _jsx("td", { children: bucketLabel(bucket, i, library) }), _jsx("td", { children: bucket.template_type ?? "" }), _jsx("td", { children: formatCostCode(bucket.cost_code, library, bucket.cost_class) }), _jsx("td", { children: bucket.cost_class })] }, `${bucket.cost_code}-${bucket.cost_class}-${i}`)))] })] }) })] }))] }));
}
