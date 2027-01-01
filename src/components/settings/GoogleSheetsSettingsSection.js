import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { DEFAULT_GOOGLE_URLS, GOOGLE_URL_FIELDS, validateGoogleUrls, } from "../../lib/googleSheetsConfig";
import { loadOrgGoogleUrls, saveOrgGoogleUrls } from "../../lib/orgSettings";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
export function GoogleSheetsSettingsSection({ onDirtyChange, onBindActions }) {
    const { user } = useAuth();
    const [urls, setUrls] = useState({ ...DEFAULT_GOOGLE_URLS });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const trackData = useMemo(() => ({ urls }), [urls]);
    const ready = !loading && Boolean(user?.id);
    const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);
    useEffect(() => {
        if (!user?.id)
            return;
        setLoading(true);
        void loadOrgGoogleUrls()
            .then((orgUrls) => {
            setUrls(orgUrls);
        })
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load mailing settings"))
            .finally(() => setLoading(false));
    }, [user?.id]);
    const persist = useCallback(async () => {
        if (!user?.id)
            return false;
        const errMsg = validateGoogleUrls(urls);
        if (errMsg) {
            setError(errMsg);
            return false;
        }
        setSaving(true);
        setMessage(null);
        setError(null);
        const orgErr = await saveOrgGoogleUrls(urls, user.id);
        setSaving(false);
        if (orgErr) {
            setError(orgErr);
            return false;
        }
        markSaved();
        setMessage("Mailing settings saved.");
        return true;
    }, [markSaved, urls, user?.id]);
    useEffect(() => {
        if (!ready || !onBindActions)
            return;
        onBindActions({
            save: persist,
            discard: () => {
                const snapshot = readBaseline();
                if (!snapshot)
                    return;
                setUrls(snapshot.urls);
            },
            getIsDirty,
        });
    }, [ready, onBindActions, persist, readBaseline, getIsDirty]);
    async function onSave(e) {
        e.preventDefault();
        await persist();
    }
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading mailing settings\u2026" });
    return (_jsxs("form", { className: "stack google-sheets-settings", onSubmit: (e) => void onSave(e), children: [(error || message) && (_jsx("div", { className: `banner ${error ? "banner-error" : "banner-ok"}`, children: error ?? message })), _jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Mailing Settings" }), _jsxs("p", { className: "muted small", children: ["Shared for everyone in JobFlow. Deploy the Field Request Order script with", " ", _jsx("strong", { children: "Anyone" }), " access. This URL is the Gmail send path for Field Tools and all JobFlow emails (", _jsx("code", { children: "sendJobFlowEmail" }), ")."] }), GOOGLE_URL_FIELDS.map(({ key, title, hint }) => (_jsxs("label", { children: [title, _jsx("input", { type: "url", value: urls[key], onChange: (e) => setUrls((prev) => ({ ...prev, [key]: e.target.value })), placeholder: "https://script.google.com/macros/s/\u2026/exec" }), _jsx("span", { className: "muted small", children: hint })] }, key)))] }), _jsx("div", { className: "row-gap", children: _jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save mailing settings" }) })] }));
}
