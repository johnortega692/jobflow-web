import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { loadWorkOrderUserSettings, resetWorkOrderFonts, resetWorkOrderLaborRates, resetWorkOrderMaterials, saveWorkOrderFonts, saveWorkOrderLaborRates, saveWorkOrderMaterials, } from "../../lib/workOrderUserSettings";
import { FONT_SETTING_FIELDS } from "../../lib/workOrderFonts";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { defaultWorkOrderFontSettings, } from "../../types/workOrderSettings";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
function emptyMaterial() {
    return { name: "", price: 0, markup_percent: 0, tax_percent: 0, category: "General" };
}
function emptyLaborRate() {
    return { name: "", billing_rate: 0, raw_cost_per_hour: 0 };
}
export function WorkOrderSettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const { user } = useAuth();
    const [materials, setMaterials] = useState([]);
    const [laborRates, setLaborRates] = useState([]);
    const [fonts, setFonts] = useState(defaultWorkOrderFontSettings());
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const trackData = useMemo(() => ({ materials, laborRates, fonts }), [materials, laborRates, fonts]);
    const ready = !loading && Boolean(user?.id);
    const { markSaved, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);
    useEffect(() => {
        if (!user?.id)
            return;
        setLoading(true);
        void loadWorkOrderUserSettings(user.id)
            .then((s) => {
            setMaterials(s.materials);
            setLaborRates(s.laborRates);
            setFonts(s.fonts);
        })
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load work order settings"))
            .finally(() => setLoading(false));
    }, [user?.id]);
    const persist = useCallback(async () => {
        if (!user?.id)
            return false;
        setSaving(true);
        setMessage(null);
        setError(null);
        const nextMaterials = materials.filter((m) => m.name.trim());
        const nextLabor = laborRates.filter((r) => r.name.trim());
        const errMat = await saveWorkOrderMaterials(user.id, nextMaterials);
        if (errMat) {
            setError(errMat);
            setSaving(false);
            return false;
        }
        const errLab = await saveWorkOrderLaborRates(user.id, nextLabor);
        if (errLab) {
            setError(errLab);
            setSaving(false);
            return false;
        }
        const errFont = await saveWorkOrderFonts(user.id, fonts);
        setSaving(false);
        if (errFont) {
            setError(errFont);
            return false;
        }
        setMaterials(nextMaterials);
        setLaborRates(nextLabor);
        markSaved();
        setMessage("Work order settings saved.");
        return true;
    }, [user?.id, materials, laborRates, fonts, markSaved]);
    const discard = useCallback(async () => {
        if (!user?.id)
            return;
        const s = await loadWorkOrderUserSettings(user.id);
        setMaterials(s.materials);
        setLaborRates(s.laborRates);
        setFonts(s.fonts);
        markSaved();
        setMessage(null);
        setError(null);
    }, [user?.id, markSaved]);
    useEffect(() => {
        if (readOnly)
            return;
        onBindActions?.({ save: persist, discard, getIsDirty });
    }, [onBindActions, persist, discard, getIsDirty, readOnly]);
    async function onSubmit(e) {
        e.preventDefault();
        await persist();
    }
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading work order settings\u2026" });
    return (_jsxs("form", { className: "stack", onSubmit: (e) => void onSubmit(e), children: [readOnly && _jsx(SharedSettingsNotice, {}), _jsxs("p", { className: "muted", children: ["Material library, labor rates, and overlay font sizes \u2014 used on the Work Orders editor (same role as desktop", " ", _jsx("code", { children: "materials.txt" }), " / ", _jsx("code", { children: "labor_rates.txt" }), ")."] }), error && _jsx("div", { className: "banner banner-error", children: error }), message && _jsx("div", { className: "banner banner-ok", children: message }), _jsxs("fieldset", { disabled: readOnly, className: "stack settings-shared-fieldset", children: [_jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "row-between wrap", children: [_jsx("h2", { children: "Material library" }), !readOnly && (_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setMaterials((m) => [...m, emptyMaterial()]), children: "Add material" }))] }), _jsx("div", { className: "table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "data-table compact", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Name" }), _jsx("th", { children: "Price" }), _jsx("th", { children: "Markup %" }), _jsx("th", { children: "Tax %" }), _jsx("th", { children: "Category" }), _jsx("th", {})] }) }), _jsx("tbody", { children: materials.map((m, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: m.name, onChange: (e) => setMaterials((rows) => rows.map((r, j) => (j === i ? { ...r, name: e.target.value } : r))) }) }), _jsx("td", { children: _jsx("input", { type: "number", step: 0.01, value: m.price || "", onChange: (e) => setMaterials((rows) => rows.map((r, j) => (j === i ? { ...r, price: Number(e.target.value) || 0 } : r))) }) }), _jsx("td", { children: _jsx("input", { type: "number", step: 0.1, value: m.markup_percent || "", onChange: (e) => setMaterials((rows) => rows.map((r, j) => (j === i ? { ...r, markup_percent: Number(e.target.value) || 0 } : r))) }) }), _jsx("td", { children: _jsx("input", { type: "number", step: 0.1, value: m.tax_percent || "", onChange: (e) => setMaterials((rows) => rows.map((r, j) => (j === i ? { ...r, tax_percent: Number(e.target.value) || 0 } : r))) }) }), _jsx("td", { children: _jsx("input", { value: m.category, onChange: (e) => setMaterials((rows) => rows.map((r, j) => (j === i ? { ...r, category: e.target.value } : r))) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setMaterials((rows) => rows.filter((_, j) => j !== i)), children: "Remove" }) })] }, i))) })] }) }), !readOnly && (_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => void resetWorkOrderMaterials(user.id).then(() => discard()), children: "Reset materials to defaults" }))] }), _jsxs("section", { className: "card stack", children: [_jsxs("div", { className: "row-between wrap", children: [_jsx("h2", { children: "Labor rates" }), !readOnly && (_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => setLaborRates((r) => [...r, emptyLaborRate()]), children: "Add rate" }))] }), _jsx("div", { className: "table-wrap settings-scroll-table-wrap", children: _jsxs("table", { className: "data-table compact", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Name" }), _jsx("th", { children: "Billing $/hr" }), _jsx("th", { children: "Raw $/hr" }), _jsx("th", {})] }) }), _jsx("tbody", { children: laborRates.map((r, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: r.name, onChange: (e) => setLaborRates((rows) => rows.map((row, j) => (j === i ? { ...row, name: e.target.value } : row))) }) }), _jsx("td", { children: _jsx("input", { type: "number", step: 0.01, value: r.billing_rate || "", onChange: (e) => setLaborRates((rows) => rows.map((row, j) => (j === i ? { ...row, billing_rate: Number(e.target.value) || 0 } : row))) }) }), _jsx("td", { children: _jsx("input", { type: "number", step: 0.01, value: r.raw_cost_per_hour || "", onChange: (e) => setLaborRates((rows) => rows.map((row, j) => j === i ? { ...row, raw_cost_per_hour: Number(e.target.value) || 0 } : row)) }) }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setLaborRates((rows) => rows.filter((_, j) => j !== i)), children: "Remove" }) })] }, i))) })] }) }), !readOnly && (_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => void resetWorkOrderLaborRates(user.id).then(() => discard()), children: "Reset labor rates to defaults" }))] }), _jsxs("section", { className: "card stack", children: [_jsx("h2", { children: "Overlay text" }), _jsxs("div", { className: "grid-3", children: [FONT_SETTING_FIELDS.map(({ key, label }) => (_jsxs("label", { children: [label, " (pt)", _jsx("input", { type: "number", min: 8, max: 36, value: fonts[key], onChange: (e) => setFonts((f) => ({ ...f, [key]: Number(e.target.value) || 14 })) })] }, key))), _jsxs("label", { children: ["Text color", _jsx("input", { type: "color", value: fonts.overlay_color, onChange: (e) => setFonts((f) => ({ ...f, overlay_color: e.target.value })) })] })] }), !readOnly && (_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => void resetWorkOrderFonts(user.id).then(() => discard()), children: "Reset fonts to defaults" }))] })] }), !readOnly && (_jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving || !getIsDirty(), children: saving ? "Saving…" : "Save work order settings" }))] }));
}
