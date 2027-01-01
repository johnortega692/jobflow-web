import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { loadCostCodeKeywordSettingsDraft, resetCostCodeKeywords, saveCostCodeKeywords, } from "../../lib/costCodeKeywordSettings";
import { defaultCostCodeKeywordEntries } from "../../lib/costCodeKeywords";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
function toRows(entries) {
    return entries.map((entry) => ({
        costCode: entry.costCode,
        keywords: entry.keywords.join(", "),
    }));
}
export function CostCodeKeywordsSettingsSection({ readOnly = false, embedded = false, onDirtyChange, onBindActions, }) {
    const { user } = useAuth();
    const [rows, setRows] = useState([]);
    const [usingCustom, setUsingCustom] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const trackData = useMemo(() => ({ rows, usingCustom }), [rows, usingCustom]);
    const ready = !loading && Boolean(user?.id);
    const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);
    useEffect(() => {
        if (!user?.id)
            return;
        setLoading(true);
        void loadCostCodeKeywordSettingsDraft(user.id)
            .then((draft) => {
            setRows(toRows(draft.entries));
            setUsingCustom(draft.usingCustom);
        })
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load cost code keywords"))
            .finally(() => setLoading(false));
    }, [user?.id]);
    const persist = useCallback(async () => {
        if (!user?.id)
            return false;
        setSaving(true);
        setMessage(null);
        setError(null);
        const next = rows
            .map((row) => ({
            costCode: row.costCode.trim(),
            keywords: row.keywords.split(/[,;\n]/).map((part) => part.trim()).filter(Boolean),
        }))
            .filter((row) => row.costCode && row.keywords.length);
        if (!next.length) {
            setSaving(false);
            setError("Add a cost code and at least one keyword before saving.");
            return false;
        }
        const err = await saveCostCodeKeywords(user.id, next);
        setSaving(false);
        if (err) {
            setError(err);
            return false;
        }
        setRows(toRows(next));
        setUsingCustom(true);
        markSaved();
        setMessage("Cost code keywords saved. Re-import the GC schedule, or use Refresh from budget, to apply them.");
        return true;
    }, [markSaved, rows, user?.id]);
    useEffect(() => {
        if (!ready || !onBindActions || readOnly)
            return;
        onBindActions({
            save: persist,
            discard: () => {
                const snapshot = readBaseline();
                if (snapshot) {
                    setRows(snapshot.rows);
                    setUsingCustom(snapshot.usingCustom);
                }
                setError(null);
                setMessage(null);
            },
            getIsDirty,
        });
    }, [getIsDirty, onBindActions, persist, readBaseline, readOnly, ready]);
    async function onSave(event) {
        event.preventDefault();
        await persist();
    }
    async function onReset() {
        if (!user?.id || readOnly)
            return;
        setResetting(true);
        setMessage(null);
        setError(null);
        const err = await resetCostCodeKeywords(user.id);
        setResetting(false);
        if (err) {
            setError(err);
            return;
        }
        setRows(toRows(defaultCostCodeKeywordEntries()));
        setUsingCustom(false);
        markSaved();
        setMessage("Restored the built-in cost code keywords.");
    }
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading cost code keywords\u2026" });
    if (!user?.id)
        return null;
    return (_jsxs("form", { className: "stack", onSubmit: (e) => void onSave(e), children: [readOnly && !embedded && _jsx(SharedSettingsNotice, {}), _jsxs("div", { children: [!embedded && _jsx("h2", { children: "Cost code keywords" }), _jsx("p", { className: "muted small", children: "Words the GC schedule uses for a cost code. A row matches when the cost code title contains every word you enter, or when you enter the cost code number. Shared company-wide." }), _jsxs("p", { className: "muted small", children: [usingCustom ? "Using your saved library." : "Using the built-in list until you save changes.", " ", rows.length, " keyword ", rows.length === 1 ? "row" : "rows", "."] })] }), error && _jsx("div", { className: "banner banner-error", children: error }), message && _jsx("div", { className: "banner banner-ok", children: message }), _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Cost code" }), _jsx("th", { children: "Keywords" }), _jsx("th", {})] }) }), _jsx("tbody", { children: rows.map((row, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: row.costCode, disabled: readOnly, "aria-label": `Cost code ${i + 1}`, placeholder: "overhead > exposed", onChange: (e) => setRows((list) => list.map((item, j) => (j === i ? { ...item, costCode: e.target.value } : item))) }) }), _jsx("td", { children: _jsx("input", { value: row.keywords, disabled: readOnly, "aria-label": `Keywords ${i + 1}`, placeholder: "exposed structure, oh exposed", onChange: (e) => setRows((list) => list.map((item, j) => (j === i ? { ...item, keywords: e.target.value } : item))) }) }), _jsx("td", { className: "paint-catalog-row-actions", children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: readOnly, onClick: () => setRows((list) => list.filter((_, j) => j !== i)), children: "Remove" }) })] }, `keyword-${i}`))) })] }) }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: readOnly, onClick: () => setRows((list) => [...list, { costCode: "", keywords: "" }]), children: "Add keyword" }), _jsx("button", { type: "button", className: "btn btn-ghost", disabled: readOnly || resetting, onClick: () => void onReset(), children: resetting ? "Resetting…" : "Reset to defaults" }), !readOnly && (_jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save keywords" }))] })] }));
}
