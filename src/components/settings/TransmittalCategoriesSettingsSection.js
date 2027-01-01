import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { TRANSMITTAL_CONTENT_CATEGORIES, defaultTransmittalContentAutoOn, loadTransmittalContentAutoOnDraft, resetTransmittalContentAutoOn, saveTransmittalContentAutoOn, } from "../../lib/transmittalCategories";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
export function TransmittalCategoriesSettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const { user } = useAuth();
    const [keys, setKeys] = useState([]);
    const [usingCustom, setUsingCustom] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const trackData = useMemo(() => ({ keys, usingCustom }), [keys, usingCustom]);
    const ready = !loading && Boolean(user?.id);
    const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);
    useEffect(() => {
        if (!user?.id)
            return;
        setLoading(true);
        void loadTransmittalContentAutoOnDraft(user.id)
            .then((draft) => {
            setKeys(draft.keys);
            setUsingCustom(draft.usingCustom);
        })
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load auto-on map"))
            .finally(() => setLoading(false));
    }, [user?.id]);
    const persist = useCallback(async () => {
        if (!user?.id)
            return false;
        setSaving(true);
        setMessage(null);
        setError(null);
        const err = await saveTransmittalContentAutoOn(user.id, keys);
        setSaving(false);
        if (err) {
            setError(err);
            return false;
        }
        setUsingCustom(true);
        markSaved();
        setMessage("Transmittal auto-on categories saved.");
        return true;
    }, [keys, markSaved, user?.id]);
    useEffect(() => {
        if (!ready || !onBindActions || readOnly)
            return;
        onBindActions({
            save: persist,
            discard: () => {
                const snapshot = readBaseline();
                if (snapshot) {
                    setKeys(snapshot.keys);
                    setUsingCustom(snapshot.usingCustom);
                }
            },
            getIsDirty,
        });
    }, [ready, onBindActions, persist, readBaseline, getIsDirty, readOnly]);
    function toggleKey(key) {
        if (readOnly)
            return;
        setKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    }
    async function onSave(e) {
        e.preventDefault();
        await persist();
    }
    async function onReset() {
        if (!user?.id)
            return;
        if (!window.confirm("Reset to the default auto-on categories?"))
            return;
        setResetting(true);
        setMessage(null);
        setError(null);
        const err = await resetTransmittalContentAutoOn(user.id);
        setResetting(false);
        if (err) {
            setError(err);
            return;
        }
        setKeys(defaultTransmittalContentAutoOn());
        setUsingCustom(false);
        markSaved();
        setMessage("Restored default auto-on categories.");
    }
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading transmittal categories\u2026" });
    if (!user?.id)
        return null;
    return (_jsxs("form", { className: "stack", onSubmit: (e) => void onSave(e), children: [readOnly && _jsx(SharedSettingsNotice, {}), _jsxs("div", { children: [_jsx("h2", { children: "Transmittal categories" }), _jsx("p", { className: "muted small", children: "Choose which cover checkboxes may turn on automatically when packages are queued or enclosures suggest them. Unchecked categories still appear on the PDF and can be toggled manually on the Transmittal tab \u2014 they just won't auto-enable." }), _jsx("p", { className: "muted small", children: usingCustom ? "Using your company auto-on list." : "Using built-in defaults." })] }), error && _jsx("div", { className: "banner banner-error", children: error }), message && _jsx("div", { className: "banner banner-ok", children: message }), _jsx("div", { className: "stack settings-transmittal-auto-list", children: TRANSMITTAL_CONTENT_CATEGORIES.map(({ key, label }) => (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: keys.includes(key), disabled: readOnly, onChange: () => toggleKey(key) }), "Auto-on: ", label] }, key))) }), !readOnly && (_jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: resetting || saving, onClick: () => void onReset(), children: resetting ? "Resetting…" : "Reset to defaults" })] }))] }));
}
