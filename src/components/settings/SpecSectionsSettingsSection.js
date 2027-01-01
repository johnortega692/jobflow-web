import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { defaultSpecSectionsList, loadSpecSectionsSettingsDraft, resetSpecSectionsToDefaults, saveSpecSections, } from "../../lib/specSections";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
function moveItem(items, from, to) {
    if (to < 0 || to >= items.length)
        return items;
    const next = [...items];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row);
    return next;
}
export function SpecSectionsSettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const { user } = useAuth();
    const [sections, setSections] = useState([]);
    const [usingCustom, setUsingCustom] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const trackData = useMemo(() => ({ sections, usingCustom }), [sections, usingCustom]);
    const ready = !loading && Boolean(user?.id);
    const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);
    useEffect(() => {
        if (!user?.id)
            return;
        setLoading(true);
        void loadSpecSectionsSettingsDraft(user.id)
            .then((draft) => {
            setSections(draft.sections);
            setUsingCustom(draft.usingCustom);
        })
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load spec sections"))
            .finally(() => setLoading(false));
    }, [user?.id]);
    const persist = useCallback(async () => {
        if (!user?.id)
            return false;
        setSaving(true);
        setMessage(null);
        setError(null);
        const next = sections.map((s) => s.trim()).filter(Boolean);
        const err = await saveSpecSections(user.id, next);
        setSaving(false);
        if (err) {
            setError(err);
            return false;
        }
        setSections(next);
        setUsingCustom(true);
        markSaved();
        setMessage("Spec section list saved.");
        return true;
    }, [markSaved, sections, user?.id]);
    useEffect(() => {
        if (!ready || !onBindActions || readOnly)
            return;
        onBindActions({
            save: persist,
            discard: () => {
                const snapshot = readBaseline();
                if (snapshot) {
                    setSections(snapshot.sections);
                    setUsingCustom(snapshot.usingCustom);
                }
            },
            getIsDirty,
        });
    }, [ready, onBindActions, persist, readBaseline, getIsDirty, readOnly]);
    async function onSave(e) {
        e.preventDefault();
        await persist();
    }
    async function onReset() {
        if (!user?.id)
            return;
        if (!window.confirm("Reset to the built-in spec section list? This removes your custom list."))
            return;
        setResetting(true);
        setMessage(null);
        setError(null);
        const err = await resetSpecSectionsToDefaults(user.id);
        setResetting(false);
        if (err) {
            setError(err);
            return;
        }
        const defaults = defaultSpecSectionsList();
        setSections(defaults);
        setUsingCustom(false);
        markSaved();
        setMessage("Restored built-in spec sections.");
    }
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading spec sections\u2026" });
    if (!user?.id)
        return null;
    return (_jsxs("form", { className: "stack", onSubmit: (e) => void onSave(e), children: [readOnly && _jsx(SharedSettingsNotice, {}), _jsxs("div", { children: [_jsx("h2", { children: "Spec sections" }), _jsx("p", { className: "muted small", children: "CSI / specification sections for paint, wallcovering, FRP, and SDS package dropdowns. Shared company-wide." }), _jsxs("p", { className: "muted small", children: [usingCustom ? "Using your custom list." : "Using built-in defaults until you save a custom list.", " ", sections.length, " section", sections.length === 1 ? "" : "s", "."] })] }), error && _jsx("div", { className: "banner banner-error", children: error }), message && _jsx("div", { className: "banner banner-ok", children: message }), _jsx("div", { className: "table-wrap", children: _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Spec section" }), _jsx("th", {})] }) }), _jsx("tbody", { children: sections.map((section, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: section, disabled: readOnly, onChange: (e) => setSections((list) => list.map((s, j) => (j === i ? e.target.value : s))), placeholder: "09 91 23 - Interior Painting" }) }), _jsxs("td", { className: "paint-catalog-row-actions", children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: readOnly || i === 0, onClick: () => setSections((list) => moveItem(list, i, i - 1)), title: "Move up", children: "\u2191" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: readOnly || i === sections.length - 1, onClick: () => setSections((list) => moveItem(list, i, i + 1)), title: "Move down", children: "\u2193" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: readOnly, onClick: () => setSections((list) => list.filter((_, j) => j !== i)), children: "Remove" })] })] }, `spec-${i}`))) })] }) }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: readOnly, onClick: () => setSections((list) => [...list, ""]), children: "Add section" }), _jsx("button", { type: "button", className: "btn btn-ghost", disabled: readOnly || resetting, onClick: () => void onReset(), children: resetting ? "Resetting…" : "Reset to defaults" }), !readOnly && (_jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save spec sections" }))] })] }));
}
