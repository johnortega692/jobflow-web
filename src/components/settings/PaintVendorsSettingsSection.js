import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { EmailAddressWarning } from "../EmailAddressWarning";
import { patchOrgSettings, patchUserSettings } from "../../lib/budgetLibrary";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
import { MailtoSetupHelp } from "./MailtoSetupHelp";
import { usePaintSettingsData } from "./paintSettingsShared";
function emptyVendor() {
    return { name: "", brand: "PPG", vendor_email: "", store_email: "" };
}
export function PaintVendorsSettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const { user, data, setData, loading, error, setError, ready, markSaved, getIsDirty, discard, } = usePaintSettingsData(onDirtyChange);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const persist = useCallback(async () => {
        if (!user?.id || !data)
            return false;
        setSaving(true);
        setMessage(null);
        setError(null);
        if (!readOnly) {
            const errOrg = await patchOrgSettings(user.id, {
                vendors: data.vendors.filter((v) => v.vendor_email.trim()),
                default_brushout_qty: data.default_brushout_qty,
            });
            if (errOrg) {
                setSaving(false);
                setError(errOrg);
                return false;
            }
        }
        const errUser = await patchUserSettings(user.id, {
            compose_email_method: data.compose_email_method,
        });
        setSaving(false);
        if (errUser) {
            setError(errUser);
            return false;
        }
        markSaved();
        setMessage(readOnly ? "Compose email preference saved." : "Paint vendor settings saved.");
        return true;
    }, [data, markSaved, readOnly, setError, user?.id]);
    useEffect(() => {
        if (!ready || !onBindActions)
            return;
        onBindActions({ save: persist, discard, getIsDirty });
    }, [ready, onBindActions, persist, discard, getIsDirty]);
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading paint vendor settings\u2026" });
    if (!data || !user?.id)
        return null;
    function setVendor(i, patch) {
        setData((d) => {
            if (!d)
                return d;
            const vendors = [...d.vendors];
            vendors[i] = { ...vendors[i], ...patch };
            return { ...d, vendors };
        });
    }
    async function onSave(e) {
        e.preventDefault();
        await persist();
    }
    return (_jsxs("form", { className: "stack paint-email-settings", onSubmit: (e) => void onSave(e), children: [readOnly && _jsx(SharedSettingsNotice, {}), (error || message) && (_jsx("div", { className: `banner ${error ? "banner-error" : "banner-ok"}`, children: error ?? message })), _jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Compose email" }), _jsxs("p", { className: "muted small", children: ["How ", _jsx("strong", { children: "Order Brushouts" }), ", transmittal relay, and sample-order emails open on your computer. Saved to your account."] }), _jsxs("label", { children: ["Open compose with", _jsxs("select", { className: "paint-field-select", value: data.compose_email_method, onChange: (e) => setData((d) => d
                                    ? { ...d, compose_email_method: e.target.value === "mailto" ? "mailto" : "gmail" }
                                    : d), children: [_jsx("option", { value: "gmail", children: "Gmail (new browser tab)" }), _jsx("option", { value: "mailto", children: "Windows default mail app (MAILTO)" })] })] }), _jsx(MailtoSetupHelp, { method: data.compose_email_method })] }), _jsxs("fieldset", { disabled: readOnly, className: "stack settings-shared-fieldset", children: [_jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Paint vendors" }), _jsxs("p", { className: "muted small", children: ["Used when you click ", _jsx("strong", { children: "Order Brushouts" }), " on paint submittals, transmittals, and brush-out requests. Uses your ", _jsx("strong", { children: "Compose email" }), " choice above. Shared company list (admin edits); overrides the default vendors.json list."] }), _jsx("div", { className: "paint-settings-table-wrap", children: _jsxs("table", { className: "paint-settings-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Name" }), _jsx("th", { children: "Brand" }), _jsx("th", { children: "Vendor email" }), _jsx("th", { children: "Store email" }), _jsx("th", {})] }) }), _jsx("tbody", { children: data.vendors.map((v, i) => (_jsxs("tr", { children: [_jsx("td", { children: _jsx("input", { value: v.name, onChange: (e) => setVendor(i, { name: e.target.value }) }) }), _jsx("td", { children: _jsx("input", { value: v.brand, onChange: (e) => setVendor(i, { brand: e.target.value }) }) }), _jsxs("td", { children: [_jsx("input", { type: "email", value: v.vendor_email, onChange: (e) => setVendor(i, { vendor_email: e.target.value }) }), _jsx(EmailAddressWarning, { value: v.vendor_email, compact: true })] }), _jsxs("td", { children: [_jsx("input", { type: "email", value: v.store_email ?? "", onChange: (e) => setVendor(i, { store_email: e.target.value }) }), _jsx(EmailAddressWarning, { value: v.store_email ?? "", compact: true })] }), _jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => setData((d) => d ? { ...d, vendors: d.vendors.filter((_, j) => j !== i) } : d), children: "Remove" }) })] }, `vendor-${i}`))) })] }) }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => setData((d) => (d ? { ...d, vendors: [...d.vendors, emptyVendor()] } : d)), children: "Add vendor" })] }), _jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Brush-out defaults" }), _jsxs("label", { className: "paint-qty-label", children: ["Default brush-out quantity (regular requests)", _jsx("input", { type: "number", min: 1, max: 99, value: data.default_brushout_qty, onChange: (e) => setData((d) => d ? { ...d, default_brushout_qty: Math.max(1, Number(e.target.value) || 1) } : d) })] })] })] }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save paint vendor settings" })] }));
}
