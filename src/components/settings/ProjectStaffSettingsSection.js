import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { EmailAddressWarning } from "../EmailAddressWarning";
import { useAuth } from "../../contexts/AuthContext";
import { defaultProjectStaffSettings, emptyStaffContact, loadProjectStaffSettings, saveProjectStaffSettings, staffContactLabel, } from "../../lib/projectStaffSettings";
import { useSettingsDirtyTracker } from "../../lib/useSettingsDirtyTracker";
import { SharedSettingsNotice } from "./SharedSettingsNotice";
function StaffContactTable({ title, description, contacts, readOnly, onChange, addLabel }) {
    function patchContact(index, patch) {
        onChange(contacts.map((c, i) => (i === index ? { ...c, ...patch } : c)));
    }
    return (_jsxs("section", { className: "stack", children: [_jsx("h2", { children: title }), _jsx("p", { className: "muted small", children: description }), _jsx("div", { className: "paint-settings-table-wrap", children: _jsxs("table", { className: "paint-settings-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Name" }), _jsx("th", { children: "Email" }), !readOnly ? _jsx("th", {}) : null] }) }), _jsx("tbody", { children: !contacts.length ? (_jsx("tr", { children: _jsx("td", { colSpan: readOnly ? 2 : 3, className: "muted small", children: "No contacts yet." }) })) : (contacts.map((c, i) => (_jsxs("tr", { children: [_jsx("td", { children: readOnly ? (c.name.trim() || "—") : (_jsx("input", { value: c.name, onChange: (e) => patchContact(i, { name: e.target.value }) })) }), _jsx("td", { children: readOnly ? (c.email.trim() || "—") : (_jsxs(_Fragment, { children: [_jsx("input", { type: "email", value: c.email, onChange: (e) => patchContact(i, { email: e.target.value }) }), _jsx(EmailAddressWarning, { value: c.email, compact: true })] })) }), !readOnly ? (_jsx("td", { children: _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: () => onChange(contacts.filter((_, j) => j !== i)), children: "Remove" }) })) : null] }, c.id)))) })] }) }), !readOnly ? (_jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => onChange([...contacts, emptyStaffContact()]), children: addLabel })) : null, contacts.length > 0 && readOnly ? (_jsx("ul", { className: "muted small stack-tight", children: contacts.map((c) => (_jsx("li", { children: staffContactLabel(c) }, c.id))) })) : null] }));
}
export function ProjectStaffSettingsSection({ readOnly = false, onDirtyChange, onBindActions, }) {
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState(null);
    const [error, setError] = useState(null);
    const trackData = data ?? defaultProjectStaffSettings();
    const ready = !loading && data !== null;
    const { markSaved, readBaseline, getIsDirty } = useSettingsDirtyTracker(trackData, ready, onDirtyChange);
    useEffect(() => {
        setLoading(true);
        void loadProjectStaffSettings()
            .then(setData)
            .catch((e) => setError(e instanceof Error ? e.message : "Could not load project staff"))
            .finally(() => setLoading(false));
    }, []);
    const persist = useCallback(async () => {
        if (!user?.id || !data || readOnly)
            return false;
        setSaving(true);
        setMessage(null);
        setError(null);
        const err = await saveProjectStaffSettings(data, user.id);
        setSaving(false);
        if (err) {
            setError(err);
            return false;
        }
        markSaved();
        setMessage("Project staff saved.");
        return true;
    }, [data, markSaved, readOnly, user?.id]);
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
    if (loading)
        return _jsx("p", { className: "muted", children: "Loading project staff\u2026" });
    return (_jsxs("div", { className: "stack", children: [readOnly ? _jsx(SharedSettingsNotice, {}) : null, error && _jsx("div", { className: "banner banner-error", children: error }), message && _jsx("div", { className: "banner banner-ok", children: message }), _jsxs("p", { className: "muted small", children: ["Office PMs appear as an optional dropdown when creating a new project.", " ", _jsx("strong", { children: "Supers and foremen are managed in Field Tools" }), " \u2014 add or edit them in the", " ", _jsx(Link, { to: "/field", target: "_blank", rel: "noopener noreferrer", children: "Field app" }), " ", "admin panel (same profiles used for PIN login and field orders)."] }), _jsx(StaffContactTable, { title: "Project managers", description: "ICBI PMs \u2014 optional on new projects; fills Job setup ICBI PM. Users with a PM job title or a matching roster name default to their profile.", contacts: trackData.project_staff_pms, readOnly: readOnly, addLabel: "Add PM", onChange: (project_staff_pms) => setData((d) => (d ? { ...d, project_staff_pms } : d)) }), !readOnly ? (_jsx("div", { className: "row-gap", children: _jsx("button", { type: "button", className: "btn btn-primary", disabled: saving, onClick: () => void persist(), children: saving ? "Saving…" : "Save PM list" }) })) : null] }));
}
