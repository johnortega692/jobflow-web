import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { DateInput } from "../components/DateInput";
import { SegmentedControl } from "../components/SegmentedControl";
import { formatMoney, computeBudgetFromCosts } from "../lib/workOrderCalc";
import { materialUnitPrice } from "../types/workOrderSettings";
import { MAX_OVERLAY_SPACING, MIN_OVERLAY_SPACING, overlayDisplayText, } from "../lib/workOrderOverlayLayout";
import { isPlaceholderEwoNumber } from "../lib/workOrderEwoDetect";
export function WorkOrderEditorSidebar(props) {
    const { activeTab, onTabChange, tabs } = props;
    return (_jsxs("aside", { className: "ewo-controls card", children: [_jsx(SegmentedControl, { className: "ewo-editor-segmented", "aria-label": "Work order editor sections", options: tabs.map((tab) => ({ value: tab.id, label: tab.label })), value: activeTab, onChange: onTabChange }), activeTab === "controls" && _jsx(ControlsPanel, { ...props }), activeTab === "setup" && _jsx(SetupPanel, { ...props }), activeTab === "materials" && _jsx(MaterialsPanel, { ...props }), activeTab === "other" && _jsx(OtherPanel, { ...props })] }));
}
function ScanSetupFields(p) {
    if (!p.hasDocument) {
        return (_jsxs("section", { className: "stack", children: [_jsx("h3", { className: "small", children: "Setup Fields" }), _jsxs("p", { className: "muted small", children: ["Upload a work order with ", _jsx("strong", { children: "Upload work order" }), " at the top of this page, then define scan areas below and run ", _jsx("strong", { children: "Auto-Detect Fields" }), "."] })] }));
    }
    return (_jsxs("section", { className: "ewo-scan-setup stack", children: [_jsx("h3", { className: "small", children: "Setup Fields" }), _jsx("p", { className: "muted small", children: "Define where OCR reads the EWO #, date, and job number on your form. Saved once to your account and reused for every upload with the same layout." }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: p.showScanBoxes, onChange: (e) => p.onShowScanBoxesChange(e.target.checked) }), "Show scan regions on document"] }), _jsxs("div", { className: `ewo-scan-area-card${p.scanSetupMode === "ewo" ? " active" : ""}`, children: [_jsxs("div", { className: "row-between wrap", children: [_jsx("strong", { className: "small", children: "EWO number area" }), _jsx("span", { className: `ewo-scan-status${p.scanBoxes.ewo ? " ok" : ""}`, children: p.scanBoxes.ewo ? "Set" : "Not set" })] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: p.onSelectEwoArea, children: "Select area" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: p.onDrawNewEwoArea, children: "Draw new area" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !p.scanBoxes.ewo, onClick: p.onResetEwoArea, children: "Reset position" })] })] }), _jsxs("div", { className: `ewo-scan-area-card${p.scanSetupMode === "job" ? " active" : ""}`, children: [_jsxs("div", { className: "row-between wrap", children: [_jsx("strong", { className: "small", children: "Job number area" }), _jsx("span", { className: `ewo-scan-status${p.scanBoxes.job ? " ok" : ""}`, children: p.scanBoxes.job ? "Set" : "Not set" })] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: p.onSelectJobArea, children: "Select area" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: p.onDrawNewJobArea, children: "Draw new area" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !p.scanBoxes.job, onClick: p.onResetJobArea, children: "Reset position" })] })] }), _jsxs("div", { className: `ewo-scan-area-card${p.scanSetupMode === "date" ? " active" : ""}`, children: [_jsxs("div", { className: "row-between wrap", children: [_jsx("strong", { className: "small", children: "EWO date area" }), _jsx("span", { className: `ewo-scan-status${p.scanBoxes.date ? " ok" : ""}`, children: p.scanBoxes.date ? "Set" : "Not set" })] }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: p.onSelectDateArea, children: "Select area" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: p.onDrawNewDateArea, children: "Draw new area" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !p.scanBoxes.date, onClick: p.onResetDateArea, children: "Reset position" })] })] }), p.scanSetupMode && (_jsx("button", { type: "button", className: "btn btn-primary btn-sm", onClick: p.onFinishScanSetup, children: "Done adjusting scan area" })), _jsx("div", { className: "row-gap wrap", children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: p.onClearScanBoxes, children: "Clear all areas" }) })] }));
}
function SetupPanel(p) {
    return (_jsxs("div", { className: "ewo-editor-tab-panel stack", children: [p.scanSetupComplete && (_jsxs("div", { className: "row-between wrap", children: [_jsx("p", { className: "muted small", style: { margin: 0 }, children: "Scan areas are saved to your account and reused for every work order upload." }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: p.onCloseSetupFields, children: "Done" })] })), _jsx(ScanSetupFields, { ...p }), p.hasDocument && p.showSetupTab && (_jsx("button", { type: "button", className: "btn btn-primary", disabled: p.ocrBusy || !p.backgroundUrl, onClick: () => void p.onAutoDetectFields(), children: p.ocrBusy ? "Detecting…" : "Auto-Detect Fields" }))] }));
}
function ControlsPanel(p) {
    const fsi = computeBudgetFromCosts(p.totals.material_cost, p.totals.raw_cost, p.totals.indirects);
    const notesFilled = p.form.notes.trim().length > 0;
    const overlayCount = p.form.overlays.length;
    const overlayGroups = (() => {
        const order = [];
        const map = new Map();
        for (const o of p.form.overlays) {
            if (!map.has(o.section)) {
                order.push(o.section);
                map.set(o.section, []);
            }
            map.get(o.section).push(o);
        }
        return order.map((section) => ({ section, items: map.get(section) }));
    })();
    const sectionTitle = {
        total: "Totals",
        material: "Material",
        labor: "Labor",
        custom: "Other",
    };
    function overlayRowValue(o) {
        if (o.amount)
            return o.amount;
        if (o.section === "total")
            return "—";
        return overlayDisplayText(o, p.form.display) || "—";
    }
    function onOverlayKeyDown(e, id) {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            p.onSelectOverlay(id);
        }
    }
    return (_jsxs("div", { className: "ewo-editor-tab-panel stack ewo-controls-panel", children: [p.hasDocument && (_jsxs("div", { className: "ewo-scan-actions", children: [_jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: p.ocrBusy || !p.backgroundUrl, title: "Auto-Detect Fields", onClick: () => void p.onAutoDetectFields(), children: p.ocrBusy ? "Detecting…" : "Auto-Detect" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", title: "Adjust scan areas\u2026", onClick: p.onOpenSetupFields, children: "Scan areas\u2026" })] })), !p.scanSetupComplete && p.hasDocument && (_jsx("p", { className: "muted small", children: "One-time setup: define where OCR reads EWO # and date on your form template." })), p.pdfPages > 1 && (_jsxs("label", { className: "ewo-field", children: [_jsx("span", { className: "ewo-field-label", children: "PDF page" }), _jsx("select", { value: p.sourcePdfPage, onChange: (e) => p.onPdfPageChange(Number(e.target.value)), children: Array.from({ length: p.pdfPages }, (_, i) => (_jsxs("option", { value: i, children: ["Page ", i + 1] }, i))) })] })), _jsxs("div", { className: "ewo-fields-grid", children: [_jsxs("label", { className: "ewo-field", children: [_jsx("span", { className: "ewo-field-label", children: "EWO #" }), _jsx("input", { value: p.ewoNumber, onChange: (e) => p.onEwoNumberChange(e.target.value), placeholder: p.ocrBusy ? "Detecting…" : "From document" })] }), _jsxs("label", { className: "ewo-field", children: [_jsx("span", { className: "ewo-field-label", children: "Job #" }), _jsx("input", { value: p.projectJobNumber, readOnly: true, className: "readonly", title: "From project" })] }), _jsxs("label", { className: "ewo-field ewo-field--full", children: [_jsx("span", { className: "ewo-field-label", children: "EWO date" }), _jsx(DateInput, { value: p.ewoDate, onChange: p.onEwoDateChange })] })] }), _jsxs("div", { className: "ewo-status-chips", children: [_jsxs("button", { type: "button", className: `ewo-status-chip${p.form.fsi_checked ? " ewo-status-chip--on" : ""}`, "aria-pressed": p.form.fsi_checked, onClick: () => p.onFieldChange("fsi_checked", !p.form.fsi_checked), children: [_jsx("span", { className: "ewo-status-chip-dot", "aria-hidden": "true" }), "Added FSI"] }), _jsxs("button", { type: "button", className: `ewo-status-chip${p.delivered ? " ewo-status-chip--on" : ""}`, "aria-pressed": p.delivered, onClick: () => p.onDeliveredChange(!p.delivered), children: [_jsx("span", { className: "ewo-status-chip-dot", "aria-hidden": "true" }), "Delivered to GC"] })] }), p.hasDocument && isPlaceholderEwoNumber(p.ewoNumber) && !p.ocrBusy && (_jsxs("p", { className: "muted small", children: ["Use ", _jsx("strong", { children: "Auto-Detect" }), " above to read EWO # from the uploaded form."] })), _jsxs("div", { className: "ewo-totals-block", children: [_jsxs("div", { className: "ewo-mini-ledger", role: "table", "aria-label": "Material and labor totals", children: [_jsxs("div", { className: "ewo-mini-ledger-row", role: "row", children: [_jsx("span", { className: "ewo-mini-ledger-label", role: "rowheader", children: "Material" }), _jsx("span", { className: "ewo-mini-ledger-value", role: "cell", children: formatMoney(p.totals.material_cost) })] }), _jsxs("div", { className: "ewo-mini-ledger-row", role: "row", children: [_jsx("span", { className: "ewo-mini-ledger-label", role: "rowheader", children: "Labor" }), _jsx("span", { className: "ewo-mini-ledger-value", role: "cell", children: formatMoney(p.totals.labor_cost) })] })] }), _jsxs("div", { className: "ewo-grand-total-bar", role: "status", children: [_jsx("span", { className: "ewo-grand-total-label", children: "Grand total" }), _jsx("strong", { className: "ewo-grand-total-value", children: formatMoney(p.totals.total_amount) })] })] }), _jsxs("details", { className: "ewo-panel-details", children: [_jsxs("summary", { className: "ewo-panel-details-summary", children: [_jsx("span", { className: "ewo-panel-details-chevron", "aria-hidden": "true" }), "FSI budget"] }), _jsx("div", { className: "ewo-panel-details-body", children: _jsxs("div", { className: "ewo-mini-ledger", role: "table", "aria-label": "FSI budget", children: [_jsxs("div", { className: "ewo-mini-ledger-row", role: "row", children: [_jsx("span", { className: "ewo-mini-ledger-label", role: "rowheader", children: "Mat (90% up)" }), _jsx("span", { className: "ewo-mini-ledger-value", role: "cell", children: formatMoney(fsi.material_minus_10) })] }), _jsxs("div", { className: "ewo-mini-ledger-row", role: "row", children: [_jsx("span", { className: "ewo-mini-ledger-label", role: "rowheader", children: "Indirects" }), _jsx("span", { className: "ewo-mini-ledger-value", role: "cell", children: formatMoney(fsi.indirects) })] }), _jsxs("div", { className: "ewo-mini-ledger-row", role: "row", children: [_jsx("span", { className: "ewo-mini-ledger-label", role: "rowheader", children: "Raw labor" }), _jsx("span", { className: "ewo-mini-ledger-value", role: "cell", children: formatMoney(fsi.raw_labor) })] }), _jsxs("div", { className: "ewo-mini-ledger-row ewo-mini-ledger-row--budget", role: "row", children: [_jsx("span", { className: "ewo-mini-ledger-label", role: "rowheader", children: "Budget" }), _jsx("span", { className: "ewo-mini-ledger-value ewo-mini-ledger-value--ok", role: "cell", children: formatMoney(fsi.budget_total) })] })] }) })] }), _jsxs("details", { className: "ewo-panel-details", children: [_jsxs("summary", { className: "ewo-panel-details-summary", children: [_jsx("span", { className: "ewo-panel-details-chevron", "aria-hidden": "true" }), "Notes", notesFilled ? " •" : ""] }), _jsx("div", { className: "ewo-panel-details-body", children: _jsx("textarea", { className: "ewo-notes-textarea", rows: 3, value: p.form.notes, onChange: (e) => p.onFieldChange("notes", e.target.value), "aria-label": "Notes" }) })] }), _jsxs("details", { className: "ewo-panel-details", open: true, children: [_jsxs("summary", { className: "ewo-panel-details-summary", children: [_jsx("span", { className: "ewo-panel-details-chevron", "aria-hidden": "true" }), "Overlays (", overlayCount, ")"] }), _jsxs("div", { className: "ewo-panel-details-body stack", children: [_jsxs("div", { className: "ewo-overlay-toolbar", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: p.onInitializeTotals, children: "Place totals" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: !p.selectedOverlayId, onClick: p.onRemoveSelectedOverlay, children: "Remove" })] }), overlayCount > 0 ? (_jsx("div", { className: "ewo-overlay-list", role: "list", children: overlayGroups.map(({ section, items }) => (_jsxs("div", { className: "ewo-overlay-group", role: "group", "aria-label": sectionTitle[section], children: [_jsx("div", { className: "ewo-overlay-group-header", children: sectionTitle[section] }), items.map((o) => (_jsxs("button", { type: "button", role: "listitem", tabIndex: 0, className: `ewo-overlay-row${p.selectedOverlayId === o.id ? " ewo-overlay-row--selected" : ""}`, onClick: () => p.onSelectOverlay(o.id), onKeyDown: (e) => onOverlayKeyDown(e, o.id), children: [_jsx("span", { className: "ewo-overlay-row-name", children: o.label || "Untitled" }), _jsx("span", { className: "ewo-overlay-row-value", children: overlayRowValue(o) })] }, o.id)))] }, section))) })) : (_jsx("p", { className: "muted small", style: { margin: 0 }, children: "No overlays yet. Use Place totals or add from Mat & Labor." }))] })] })] }));
}
const RECENT_MATERIALS_KEY = "jobflow.ewo.recent-materials";
const RECENT_MATERIALS_MAX = 3;
function loadRecentMaterialNames() {
    try {
        const raw = localStorage.getItem(RECENT_MATERIALS_KEY);
        if (!raw)
            return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed))
            return [];
        return parsed.filter((x) => typeof x === "string" && x.trim().length > 0).slice(0, RECENT_MATERIALS_MAX);
    }
    catch {
        return [];
    }
}
function saveRecentMaterialNames(names) {
    try {
        localStorage.setItem(RECENT_MATERIALS_KEY, JSON.stringify(names.slice(0, RECENT_MATERIALS_MAX)));
    }
    catch {
        // ignore quota / private mode
    }
}
function pushRecentMaterialName(name, current) {
    const next = [name, ...current.filter((n) => n !== name)].slice(0, RECENT_MATERIALS_MAX);
    saveRecentMaterialNames(next);
    return next;
}
function SearchMagnifierIcon() {
    return (_jsxs("svg", { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", "aria-hidden": true, focusable: false, className: "ewo-material-search-icon", children: [_jsx("circle", { cx: "7", cy: "7", r: "4.25" }), _jsx("path", { d: "M10.5 10.5 13.5 13.5" })] }));
}
function PlusIcon() {
    return (_jsxs("svg", { width: 12, height: 12, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", "aria-hidden": true, focusable: false, className: "ewo-plus-icon", children: [_jsx("path", { d: "M8 3.5v9" }), _jsx("path", { d: "M3.5 8h9" })] }));
}
function FontLedgerLabel({ text }) {
    const space = text.indexOf(" ");
    if (space < 0)
        return _jsx("strong", { children: text });
    return (_jsxs(_Fragment, { children: [_jsx("strong", { children: text.slice(0, space) }), text.slice(space)] }));
}
const FONT_LEDGER_ROWS = [
    { key: "material", label: "Material rows", inputAria: "Mat pt" },
    { key: "material_total1", label: "Material total 1", inputAria: "Mat T1 pt" },
    { key: "material_total2", label: "Material total 2", inputAria: "Mat T2 pt" },
    { key: "labor", label: "Labor rows", inputAria: "Labor pt" },
    { key: "labor_total", label: "Labor total 1", inputAria: "Lab T1 pt" },
    { key: "labor_total2", label: "Labor total 2", inputAria: "Lab T2 pt" },
    { key: "grand_total", label: "Grand total", inputAria: "Grand pt" },
];
function MaterialsPanel(p) {
    const [query, setQuery] = useState("");
    const [highlightIndex, setHighlightIndex] = useState(0);
    const [recentNames, setRecentNames] = useState(() => loadRecentMaterialNames());
    const listRef = useRef(null);
    const matches = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q)
            return p.materials;
        return p.materials.filter((m) => {
            const name = m.name.toLowerCase();
            const category = (m.category || "General").toLowerCase();
            return name.includes(q) || category.includes(q);
        });
    }, [p.materials, query]);
    const recentItems = useMemo(() => {
        return recentNames
            .map((name) => p.materials.find((m) => m.name === name))
            .filter((m) => Boolean(m));
    }, [recentNames, p.materials]);
    const selectedItem = useMemo(() => p.materials.find((m) => m.name === p.selectedMaterial) ?? null, [p.materials, p.selectedMaterial]);
    useEffect(() => {
        setHighlightIndex(0);
    }, [query, matches.length]);
    useEffect(() => {
        const el = listRef.current?.querySelector(`[data-mat-index="${highlightIndex}"]`);
        el?.scrollIntoView({ block: "nearest" });
    }, [highlightIndex]);
    function selectMaterial(name) {
        p.onSelectedMaterialChange(name);
    }
    function clearSelection() {
        p.onSelectedMaterialChange("");
    }
    function onSearchKeyDown(e) {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            if (!matches.length)
                return;
            setHighlightIndex((i) => Math.min(i + 1, matches.length - 1));
            return;
        }
        if (e.key === "ArrowUp") {
            e.preventDefault();
            if (!matches.length)
                return;
            setHighlightIndex((i) => Math.max(i - 1, 0));
            return;
        }
        if (e.key === "Enter") {
            e.preventDefault();
            const hit = matches[highlightIndex];
            if (hit)
                selectMaterial(hit.name);
        }
    }
    function onAddMaterial() {
        if (!p.selectedMaterial)
            return;
        const name = p.selectedMaterial;
        if (!p.onAddMaterialToCanvas())
            return;
        setRecentNames((prev) => pushRecentMaterialName(name, prev));
    }
    return (_jsxs("div", { className: "ewo-editor-tab-panel stack ewo-mat-labor-panel", children: [_jsxs("section", { className: "ewo-panel-section", children: [_jsx("h3", { className: "ewo-panel-section-title", children: "Material" }), recentItems.length > 0 && (_jsxs("div", { className: "ewo-material-recents", "aria-label": "Recent materials", children: [_jsx("span", { className: "ewo-material-recents-label muted", children: "Recent:" }), recentItems.map((m) => (_jsx("button", { type: "button", className: `ewo-material-recent-chip${p.selectedMaterial === m.name ? " ewo-material-recent-chip--active" : ""}`, onClick: () => selectMaterial(m.name), children: m.name }, m.name)))] })), _jsxs("div", { className: "ewo-material-search", children: [_jsx(SearchMagnifierIcon, {}), _jsx("input", { type: "search", className: "ewo-material-search-input", value: query, placeholder: "Search materials\u2026", "aria-label": "Search materials", "aria-controls": "ewo-material-results", "aria-autocomplete": "list", onChange: (e) => setQuery(e.target.value), onKeyDown: onSearchKeyDown })] }), _jsx("div", { id: "ewo-material-results", className: "ewo-material-results", role: "listbox", "aria-label": "Material search results", ref: listRef, children: matches.length === 0 ? (_jsxs("p", { className: "ewo-material-empty muted", children: ["No matches \u2014 add items in", " ", _jsx(Link, { to: "/settings", state: { tab: "work-orders" }, children: "Settings \u2192 Work orders" })] })) : (matches.map((m, index) => {
                            const selected = p.selectedMaterial === m.name;
                            const highlighted = index === highlightIndex;
                            return (_jsxs("button", { type: "button", role: "option", "data-mat-index": index, "aria-selected": selected, className: `ewo-material-result${highlighted ? " ewo-material-result--highlight" : ""}${selected ? " ewo-material-result--selected" : ""}`, onClick: () => selectMaterial(m.name), onMouseEnter: () => setHighlightIndex(index), children: [_jsx("span", { className: "ewo-material-result-name", children: m.name }), _jsx("span", { className: "ewo-material-result-category", children: m.category || "General" }), _jsx("span", { className: "ewo-material-result-price", children: formatMoney(materialUnitPrice(m)) })] }, m.name));
                        })) }), selectedItem && (_jsxs("div", { className: "ewo-material-selected", role: "status", children: [_jsx("span", { className: "ewo-material-selected-name", children: selectedItem.name }), _jsx("span", { className: "ewo-material-selected-price muted", children: formatMoney(materialUnitPrice(selectedItem)) }), _jsx("button", { type: "button", className: "ewo-material-selected-clear", "aria-label": "Clear selected material", onClick: clearSelection, children: "\u2715" })] })), _jsxs("div", { className: "ewo-inline-action-row", children: [_jsxs("label", { className: "ewo-field ewo-field--qty", children: [_jsx("span", { className: "ewo-field-label", children: "Qty" }), _jsx("input", { type: "number", min: 0, step: 1, value: p.materialQty, onChange: (e) => p.onMaterialQtyChange(e.target.value) })] }), _jsxs("button", { type: "button", className: "btn btn-secondary btn-sm ewo-add-btn", disabled: !p.selectedMaterial, onClick: onAddMaterial, children: [_jsx(PlusIcon, {}), "Add material"] })] }), _jsxs("p", { className: "ewo-panel-footnote muted", children: ["Library items come from", " ", _jsx(Link, { to: "/settings", state: { tab: "work-orders" }, children: "Settings \u2192 Work orders" })] })] }), _jsxs("section", { className: "ewo-panel-section", children: [_jsx("h3", { className: "ewo-panel-section-title", children: "Labor" }), _jsxs("div", { className: "ewo-inline-action-row", children: [_jsxs("label", { className: "ewo-field ewo-field--qty", children: [_jsx("span", { className: "ewo-field-label", children: "Hours" }), _jsx("input", { type: "number", min: 0, step: 0.5, value: p.form.hours || "", onChange: (e) => p.onFieldChange("hours", Number(e.target.value) || 0) })] }), _jsxs("label", { className: "ewo-field ewo-field--flex", children: [_jsx("span", { className: "ewo-field-label", children: "Rate" }), _jsxs("select", { className: "ewo-dark-select", value: p.form.labor_rate_name, onChange: (e) => p.onLaborRateChange(e.target.value), children: [_jsx("option", { value: "", children: "\u2014 Select \u2014" }), p.laborRates.map((r) => (_jsx("option", { value: r.name, children: r.name }, r.name)))] })] })] }), _jsxs("button", { type: "button", className: "btn btn-secondary btn-sm ewo-add-btn", onClick: p.onAddLaborToCanvas, children: [_jsx(PlusIcon, {}), "Add labor"] })] }), _jsxs("section", { className: "ewo-panel-section", children: [_jsx("h3", { className: "ewo-panel-section-title", children: "Quick add" }), _jsxs("div", { className: "ewo-inline-action-row", children: [_jsxs("label", { className: "ewo-field ewo-field--flex", children: [_jsx("span", { className: "ewo-field-label", children: "Parking $" }), _jsx("input", { value: p.parkingAmount, onChange: (e) => p.onParkingAmountChange(e.target.value) })] }), _jsxs("button", { type: "button", className: "btn btn-secondary btn-sm ewo-add-btn ewo-add-btn--compact", onClick: p.onAddParkingToCanvas, children: [_jsx(PlusIcon, {}), "Parking"] })] }), _jsxs("div", { className: "ewo-inline-action-row", children: [_jsxs("label", { className: "ewo-field ewo-field--qty", children: [_jsx("span", { className: "ewo-field-label", children: "Sup. hrs" }), _jsx("input", { value: p.supervisionHours, onChange: (e) => p.onSupervisionHoursChange(e.target.value) })] }), _jsxs("label", { className: "ewo-field ewo-field--flex", children: [_jsx("span", { className: "ewo-field-label", children: "Rate" }), _jsx("input", { value: p.supervisionRate, onChange: (e) => p.onSupervisionRateChange(e.target.value) })] }), _jsxs("button", { type: "button", className: "btn btn-secondary btn-sm ewo-add-btn ewo-add-btn--compact", onClick: p.onAddSupervisionToCanvas, children: [_jsx(PlusIcon, {}), "Add"] })] })] })] }));
}
function OtherPanel(p) {
    return (_jsxs("div", { className: "ewo-editor-tab-panel stack ewo-other-panel", children: [p.hasDocument && (_jsxs("details", { className: "ewo-panel-details", children: [_jsxs("summary", { className: "ewo-panel-details-summary", children: [_jsx("span", { className: "ewo-panel-details-chevron", "aria-hidden": "true" }), "Enhance scan"] }), _jsxs("div", { className: "ewo-panel-details-body stack", children: [[
                                ["ink", "Ink", "Darken"],
                                ["paper", "Paper", "Lighten"],
                                ["contrast", "Contrast", undefined],
                                ["sharpness", "Sharpness", undefined],
                            ].map(([key, label, tip]) => (_jsxs("div", { className: "ewo-slider-row", children: [_jsx("span", { className: "ewo-slider-label ewo-slider-label--scan", title: tip, children: label }), _jsx("input", { type: "range", className: "ewo-range", min: 0, max: 100, value: p.form.scan_enhance[key], "aria-label": tip ? `${label} (${tip.toLowerCase()})` : label, onChange: (e) => p.onFieldChange("scan_enhance", {
                                            ...p.form.scan_enhance,
                                            [key]: Number(e.target.value),
                                        }) }), _jsx("span", { className: "ewo-value-pill", children: p.form.scan_enhance[key] })] }, key))), _jsx("button", { type: "button", className: "ewo-quiet-reset", onClick: p.onResetScanEnhance, children: "Reset" })] })] })), _jsxs("section", { className: "ewo-panel-section", children: [_jsx("h3", { className: "ewo-panel-section-title", children: "Line spacing" }), _jsxs("div", { className: "ewo-slider-row", children: [_jsx("span", { className: "ewo-slider-label", children: "Material" }), _jsx("input", { type: "range", className: "ewo-range", min: MIN_OVERLAY_SPACING, max: MAX_OVERLAY_SPACING, value: p.form.text_spacing.material, onChange: (e) => p.onFieldChange("text_spacing", {
                                    ...p.form.text_spacing,
                                    material: Number(e.target.value),
                                }), "aria-label": "Material spacing" }), _jsx("span", { className: "ewo-value-pill", children: p.form.text_spacing.material })] }), _jsxs("div", { className: "ewo-slider-row", children: [_jsx("span", { className: "ewo-slider-label", children: "Labor" }), _jsx("input", { type: "range", className: "ewo-range", min: MIN_OVERLAY_SPACING, max: MAX_OVERLAY_SPACING, value: p.form.text_spacing.labor, onChange: (e) => p.onFieldChange("text_spacing", {
                                    ...p.form.text_spacing,
                                    labor: Number(e.target.value),
                                }), "aria-label": "Labor spacing" }), _jsx("span", { className: "ewo-value-pill", children: p.form.text_spacing.labor })] })] }), _jsxs("section", { className: "ewo-panel-section", children: [_jsx("h3", { className: "ewo-panel-section-title", children: "Text appearance" }), _jsxs("div", { className: "ewo-font-ledger", role: "table", "aria-label": "Text appearance", children: [FONT_LEDGER_ROWS.map(({ key, label, inputAria }) => (_jsxs("div", { className: "ewo-font-ledger-row", role: "row", children: [_jsx("span", { className: "ewo-font-ledger-label", role: "rowheader", children: _jsx(FontLedgerLabel, { text: label }) }), _jsx("span", { className: "ewo-font-ledger-cell", role: "cell", children: _jsx("input", { type: "number", min: 8, max: 36, className: "ewo-font-pt-input", value: p.fonts[key], "aria-label": inputAria, title: inputAria, onChange: (e) => p.onFontsChange({ ...p.fonts, [key]: Number(e.target.value) || 14 }) }) })] }, key))), _jsxs("div", { className: "ewo-font-ledger-row", role: "row", children: [_jsx("span", { className: "ewo-font-ledger-label", role: "rowheader", children: _jsx(FontLedgerLabel, { text: "Overlay color" }) }), _jsx("span", { className: "ewo-font-ledger-cell", role: "cell", children: _jsx("input", { type: "color", className: "ewo-font-color-input", value: p.fonts.overlay_color, "aria-label": "Overlay color", onChange: (e) => p.onFontsChange({ ...p.fonts, overlay_color: e.target.value }) }) })] })] }), _jsx("button", { type: "button", className: "btn btn-primary btn-sm ewo-apply-fonts-btn", onClick: p.onApplyFontsToAll, children: "Apply font settings" }), _jsxs("p", { className: "ewo-panel-footnote muted", children: ["Applies to this document \u00B7 defaults in", " ", _jsx(Link, { to: "/settings", state: { tab: "work-orders" }, children: "Settings \u2192 Work orders" })] })] })] }));
}
