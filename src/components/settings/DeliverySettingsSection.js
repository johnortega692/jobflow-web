import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { EmailAddressWarning } from "../EmailAddressWarning";
import { useAuth } from "../../contexts/AuthContext";
import { DEFAULT_DELIVERY_SCHEDULING, loadDeliverySettings, saveDeliverySettings, } from "../../lib/deliverySettings";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
export function DeliverySettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const { user } = useAuth();
    const [data, setData] = useState(DEFAULT_DELIVERY_SCHEDULING);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const ready = !loading && Boolean(user?.id);
    const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(data, ready, onDirtyChange);
    useEffect(() => {
        if (!user?.id)
            return;
        setLoading(true);
        void loadDeliverySettings(user.id)
            .then(setData)
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load delivery settings"))
            .finally(() => setLoading(false));
    }, [user?.id]);
    const persist = useCallback(async () => {
        if (!user?.id)
            return false;
        setSaving(true);
        setMessage(null);
        setError(null);
        const err = await saveDeliverySettings(user.id, data);
        setSaving(false);
        if (err) {
            setError(err);
            return false;
        }
        markSaved();
        setMessage("Delivery address and warehouse info saved.");
        return true;
    }, [data, markSaved, user?.id]);
    useEffect(() => {
        if (!ready || !onBindActions || readOnly)
            return;
        onBindActions({
            save: persist,
            discard: () => {
                const snapshot = readBaseline();
                if (snapshot)
                    setData(snapshot);
            },
            getIsDirty,
        });
    }, [ready, onBindActions, persist, readBaseline, getIsDirty, readOnly]);
    async function onSave(e) {
        e.preventDefault();
        await persist();
    }
    function patch(partial) {
        setData((d) => ({ ...d, ...partial }));
    }
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading delivery settings\u2026" });
    if (!user?.id)
        return null;
    return (_jsxs("form", { className: "stack delivery-settings", onSubmit: (e) => void onSave(e), children: [readOnly && _jsx(SharedSettingsNotice, {}), _jsxs("div", { children: [_jsx("h2", { children: "Order forms \u2014 delivery & warehouse" }), _jsx("p", { className: "muted small", children: "Used on wallcovering purchase order PDFs and as the default delivery address when ordering materials." })] }), (error || message) && (_jsx("div", { className: `banner ${error ? "banner-error" : "banner-ok"}`, children: error ?? message })), _jsxs("fieldset", { disabled: readOnly, className: "stack settings-shared-fieldset", children: [_jsxs("label", { children: ["Default delivery address", _jsx("input", { value: data.default_delivery_address, onChange: (e) => patch({ default_delivery_address: e.target.value }), placeholder: DEFAULT_DELIVERY_SCHEDULING.default_delivery_address })] }), _jsxs("div", { className: "grid-2", children: [_jsxs("label", { children: ["Warehouse contact name", _jsx("input", { value: data.warehouse_contact_name, onChange: (e) => patch({ warehouse_contact_name: e.target.value }) })] }), _jsxs("label", { children: ["Warehouse contact email", _jsx("input", { type: "email", value: data.warehouse_contact_email, onChange: (e) => patch({ warehouse_contact_email: e.target.value }) }), _jsx(EmailAddressWarning, { value: data.warehouse_contact_email, compact: true })] }), _jsxs("label", { children: ["Warehouse cell", _jsx("input", { value: data.warehouse_contact_cell, onChange: (e) => patch({ warehouse_contact_cell: e.target.value }) })] }), _jsxs("label", { children: ["Main office phone", _jsx("input", { value: data.warehouse_main_office, onChange: (e) => patch({ warehouse_main_office: e.target.value }) })] })] }), _jsxs("label", { children: ["Receiving hours", _jsx("input", { value: data.receiving_hours, onChange: (e) => patch({ receiving_hours: e.target.value }) })] }), _jsxs("label", { children: ["Dock restrictions", _jsx("textarea", { rows: 2, value: data.dock_restrictions, onChange: (e) => patch({ dock_restrictions: e.target.value }) })] }), _jsxs("label", { children: ["Is a lift gate needed?", _jsx("textarea", { rows: 2, value: data.lift_gate_needed, onChange: (e) => patch({ lift_gate_needed: e.target.value }) })] }), _jsxs("label", { children: ["Closing note (printed at bottom of delivery section)", _jsx("textarea", { rows: 3, value: data.closing_note, onChange: (e) => patch({ closing_note: e.target.value }) })] })] }), !readOnly && (_jsx("div", { className: "row-gap", children: _jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save delivery settings" }) }))] }));
}
