import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { GRANTABLE_SETTINGS_TABS, SETTINGS_MENU_GROUP_META, defaultGrantableSettingsTabIds, effectiveGrantableSettingsTabs, settingsMenuGroup, } from "../../config/settingsTabs";
import { approveUser, createOfficeUser, loadApprovedUsers, loadPendingUsers, rejectUser, setUserJobRole, setUserSettingsTabs, setUserAppRole, } from "../../lib/userApprovals";
import { JOB_ROLE_OPTIONS, normalizeJobRoleSlug } from "../../types/jobRoles";
import { useAuth } from "../../contexts/AuthContext";
function formatWhen(value) {
    if (!value)
        return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime()))
        return value;
    return d.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
    });
}
function sameTabIds(a, b) {
    if (a.length !== b.length)
        return false;
    const left = [...a].sort();
    const right = [...b].sort();
    return left.every((id, i) => id === right[i]);
}
export function UserApprovalsSettingsSection() {
    const { user, refreshProfile } = useAuth();
    const [users, setUsers] = useState([]);
    const [approvedUsers, setApprovedUsers] = useState([]);
    const [roleDrafts, setRoleDrafts] = useState({});
    const [tabDrafts, setTabDrafts] = useState({});
    const [adminDrafts, setAdminDrafts] = useState({});
    const [loading, setLoading] = useState(true);
    const [approvedLoading, setApprovedLoading] = useState(true);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const [newEmail, setNewEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [newPasswordAgain, setNewPasswordAgain] = useState("");
    const [creating, setCreating] = useState(false);
    const reloadPending = useCallback(async () => {
        setLoading(true);
        setError(null);
        const result = await loadPendingUsers();
        setLoading(false);
        if (result.error) {
            setError(result.error);
            setUsers([]);
            return;
        }
        setUsers(result.users);
    }, []);
    const reloadApproved = useCallback(async () => {
        setApprovedLoading(true);
        const result = await loadApprovedUsers();
        setApprovedLoading(false);
        if (result.error) {
            setError(result.error);
            setApprovedUsers([]);
            setRoleDrafts({});
            setTabDrafts({});
            setAdminDrafts({});
            return;
        }
        setApprovedUsers(result.users);
        setRoleDrafts(Object.fromEntries(result.users.map((row) => [row.userId, normalizeJobRoleSlug(row.jobRole)])));
        setTabDrafts(Object.fromEntries(result.users.map((row) => [row.userId, effectiveGrantableSettingsTabs(row.settingsTabs)])));
        setAdminDrafts(Object.fromEntries(result.users.map((row) => [row.userId, row.appRole === "admin"])));
    }, []);
    const reload = useCallback(async () => {
        await Promise.all([reloadPending(), reloadApproved()]);
    }, [reloadApproved, reloadPending]);
    useEffect(() => {
        void reload();
    }, [reload]);
    async function onApprove(userId) {
        setBusyId(userId);
        setMessage(null);
        setError(null);
        const err = await approveUser(userId);
        setBusyId(null);
        if (err) {
            setError(err);
            return;
        }
        setMessage("User approved.");
        await reload();
    }
    async function onReject(pending) {
        if (!window.confirm(`Reject and delete the account for ${pending.email}?`))
            return;
        setBusyId(pending.userId);
        setMessage(null);
        setError(null);
        const err = await rejectUser(pending.userId);
        setBusyId(null);
        if (err) {
            setError(err);
            return;
        }
        setMessage("User rejected.");
        await reload();
    }
    function toggleTab(userId, tabId) {
        setTabDrafts((prev) => {
            const current = prev[userId] ?? defaultGrantableSettingsTabIds();
            const next = current.includes(tabId)
                ? current.filter((id) => id !== tabId)
                : [...current, tabId];
            return { ...prev, [userId]: next };
        });
    }
    async function onSaveUser(approvedUser) {
        const nextRole = normalizeJobRoleSlug(roleDrafts[approvedUser.userId] ?? "");
        const nextTabs = tabDrafts[approvedUser.userId] ?? defaultGrantableSettingsTabIds();
        const nextIsAdmin = Boolean(adminDrafts[approvedUser.userId]);
        const wasAdmin = approvedUser.appRole === "admin";
        const roleDirty = nextRole !== normalizeJobRoleSlug(approvedUser.jobRole);
        const adminDirty = nextIsAdmin !== wasAdmin;
        const tabsDirty = !nextIsAdmin && !sameTabIds(nextTabs, effectiveGrantableSettingsTabs(approvedUser.settingsTabs));
        if (!roleDirty && !tabsDirty && !adminDirty)
            return;
        if (adminDirty) {
            const ok = window.confirm(nextIsAdmin
                ? `Give ${approvedUser.email || "this user"} JobFlow admin access? They will be able to edit company settings for everyone.`
                : `Remove JobFlow admin access from ${approvedUser.email || "this user"}? They will only see the Settings sections you grant.`);
            if (!ok)
                return;
        }
        setBusyId(approvedUser.userId);
        setMessage(null);
        setError(null);
        const errors = [];
        if (adminDirty && !nextIsAdmin) {
            const err = await setUserAppRole(approvedUser.userId, false);
            if (err)
                errors.push(err);
        }
        if (!errors.length && roleDirty) {
            const err = await setUserJobRole(approvedUser.userId, nextRole);
            if (err)
                errors.push(err);
        }
        if (!errors.length && tabsDirty) {
            const err = await setUserSettingsTabs(approvedUser.userId, nextTabs);
            if (err)
                errors.push(err);
        }
        if (!errors.length && adminDirty && nextIsAdmin) {
            const err = await setUserAppRole(approvedUser.userId, true);
            if (err)
                errors.push(err);
        }
        setBusyId(null);
        if (errors.length) {
            setError(errors.join(" "));
            return;
        }
        setMessage(`Updated ${approvedUser.email || approvedUser.userId}.`);
        if (user?.id === approvedUser.userId) {
            await refreshProfile();
        }
        await reloadApproved();
    }
    async function onCreateAccount(event) {
        event.preventDefault();
        setMessage(null);
        setError(null);
        if (newPassword !== newPasswordAgain) {
            setError("Those passwords do not match.");
            return;
        }
        setCreating(true);
        try {
            const err = await createOfficeUser(newEmail.trim(), newPassword);
            if (err) {
                setError(err);
                return;
            }
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not create that account.");
            return;
        }
        finally {
            setCreating(false);
        }
        setMessage(`${newEmail.trim()} can sign in with the password you set.`);
        setNewEmail("");
        setNewPassword("");
        setNewPasswordAgain("");
        await reloadApproved();
    }
    return (_jsxs("div", { className: "stack", children: [_jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Create an office account" }), _jsx("p", { className: "muted small", children: "Only an admin can add someone to JobFlow. They sign in with the email and password you set here." }), _jsxs("form", { className: "stack", onSubmit: (event) => void onCreateAccount(event), children: [_jsxs("label", { children: ["Email", _jsx("input", { type: "email", value: newEmail, onChange: (event) => setNewEmail(event.target.value), required: true, autoComplete: "off", disabled: creating })] }), _jsxs("label", { children: ["Password", _jsx("input", { type: "password", value: newPassword, onChange: (event) => setNewPassword(event.target.value), required: true, minLength: 8, autoComplete: "new-password", disabled: creating })] }), _jsxs("label", { children: ["Password again", _jsx("input", { type: "password", value: newPasswordAgain, onChange: (event) => setNewPasswordAgain(event.target.value), required: true, minLength: 8, autoComplete: "new-password", disabled: creating })] }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: creating, style: { justifySelf: "start" }, children: creating ? "Creating…" : "Create account" })] })] }), _jsxs("section", { className: "stack", children: [_jsx("h2", { children: "User approvals" }), _jsx("p", { className: "muted small", children: "These people signed up the old way and still cannot open JobFlow until you approve or reject them." }), error && _jsx("div", { className: "banner banner-error", children: error }), message && _jsx("div", { className: "banner banner-ok", children: message }), loading ? (_jsx("p", { className: "muted", children: "Loading pending users\u2026" })) : users.length === 0 ? (_jsx("p", { className: "muted", children: "No users waiting for approval." })) : (_jsx("div", { className: "card", children: _jsxs("table", { className: "data-table", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: "Email" }), _jsx("th", { children: "Signed up" }), _jsx("th", { "aria-label": "Actions" })] }) }), _jsx("tbody", { children: users.map((pending) => (_jsxs("tr", { children: [_jsx("td", { children: pending.email || pending.userId }), _jsx("td", { className: "muted", children: formatWhen(pending.createdAt) }), _jsx("td", { children: _jsxs("div", { style: { display: "flex", gap: 8, justifyContent: "flex-end" }, children: [_jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: busyId === pending.userId, onClick: () => void onApprove(pending.userId), children: busyId === pending.userId ? "…" : "Approve" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", disabled: busyId === pending.userId, onClick: () => void onReject(pending), children: "Reject" })] }) })] }, pending.userId))) })] }) }))] }), _jsxs("section", { className: "stack", children: [_jsx("h2", { children: "Team roles" }), _jsxs("p", { className: "muted small", children: ["Informational office roles shown on each user's profile. Use ", _jsx("strong", { children: "Admin access" }), " to give another person full company Settings (same as your Admin badge). You cannot change your own admin access or remove the last admin. Regular users only see the Settings sections you check below. My Profile is always available."] }), approvedLoading ? (_jsx("p", { className: "muted", children: "Loading approved users\u2026" })) : approvedUsers.length === 0 ? (_jsx("p", { className: "muted", children: "No approved users yet." })) : (_jsx("div", { className: "stack settings-user-access-list", children: approvedUsers.map((approvedUser) => {
                            const draft = roleDrafts[approvedUser.userId] ?? normalizeJobRoleSlug(approvedUser.jobRole);
                            const tabDraft = tabDrafts[approvedUser.userId] ?? effectiveGrantableSettingsTabs(approvedUser.settingsTabs);
                            const adminDraft = adminDrafts[approvedUser.userId] ?? approvedUser.appRole === "admin";
                            const wasAdmin = approvedUser.appRole === "admin";
                            const isSelf = user?.id === approvedUser.userId;
                            const savedAdminCount = approvedUsers.filter((row) => row.appRole === "admin").length;
                            const isLastAdmin = wasAdmin && savedAdminCount <= 1;
                            const adminLocked = isSelf || isLastAdmin;
                            const roleDirty = draft !== normalizeJobRoleSlug(approvedUser.jobRole);
                            const adminDirty = adminDraft !== wasAdmin;
                            const tabsDirty = !adminDraft &&
                                !sameTabIds(tabDraft, effectiveGrantableSettingsTabs(approvedUser.settingsTabs));
                            const dirty = roleDirty || tabsDirty || adminDirty;
                            return (_jsxs("div", { className: "card stack settings-user-access-card", children: [_jsxs("div", { className: "settings-user-access-head", children: [_jsxs("div", { children: [_jsx("p", { className: "settings-user-access-email", children: approvedUser.email || approvedUser.userId }), _jsxs("p", { className: "muted small", style: { margin: 0 }, children: ["Approved ", formatWhen(approvedUser.approvedAt), wasAdmin ? " · Admin" : "", isSelf ? " · you" : ""] })] }), _jsxs("div", { className: "settings-user-access-role", children: [_jsxs("label", { className: "checkbox-row settings-user-admin-toggle", children: [_jsx("input", { type: "checkbox", checked: adminDraft, disabled: busyId === approvedUser.userId || adminLocked, onChange: (e) => setAdminDrafts((prev) => ({ ...prev, [approvedUser.userId]: e.target.checked })) }), "Admin access"] }), _jsxs("label", { children: ["Role", _jsx("select", { value: draft, disabled: busyId === approvedUser.userId, onChange: (e) => setRoleDrafts((prev) => ({ ...prev, [approvedUser.userId]: e.target.value })), children: JOB_ROLE_OPTIONS.map((option) => (_jsx("option", { value: option.value, children: option.label }, option.value || "none"))) })] }), _jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: !dirty || busyId === approvedUser.userId, onClick: () => void onSaveUser(approvedUser), children: busyId === approvedUser.userId ? "…" : "Save" })] })] }), isSelf ? (_jsx("p", { className: "muted small", style: { margin: 0 }, children: "You cannot change your own admin access." })) : isLastAdmin ? (_jsx("p", { className: "muted small", style: { margin: 0 }, children: "This is the last admin, so admin access cannot be removed." })) : adminDraft ? (_jsx("p", { className: "muted small", style: { margin: 0 }, children: "This account is an admin and always has every Settings section." })) : (_jsxs("div", { className: "stack", children: [_jsxs("div", { className: "settings-user-access-tools", children: [_jsx("p", { className: "muted small", style: { margin: 0 }, children: "Settings access" }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "link-btn small", disabled: busyId === approvedUser.userId, onClick: () => setTabDrafts((prev) => ({
                                                                    ...prev,
                                                                    [approvedUser.userId]: defaultGrantableSettingsTabIds(),
                                                                })), children: "Select all" }), _jsx("button", { type: "button", className: "link-btn small", disabled: busyId === approvedUser.userId, onClick: () => setTabDrafts((prev) => ({ ...prev, [approvedUser.userId]: [] })), children: "Clear" })] })] }), _jsx("div", { className: "settings-user-access-grid", children: ["user", "admin"].map((groupId) => {
                                                    const rows = GRANTABLE_SETTINGS_TABS.filter((tab) => settingsMenuGroup(tab) === groupId);
                                                    if (!rows.length)
                                                        return null;
                                                    return (_jsxs("div", { className: "settings-user-access-group", children: [_jsx("p", { className: "settings-nav-group-label", children: SETTINGS_MENU_GROUP_META[groupId].label }), rows.map((tab) => (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: tabDraft.includes(tab.id), disabled: busyId === approvedUser.userId, onChange: () => toggleTab(approvedUser.userId, tab.id) }), tab.label] }, tab.id)))] }, groupId));
                                                }) })] }))] }, approvedUser.userId));
                        }) }))] }), _jsx("button", { type: "button", className: "btn btn-ghost", onClick: () => void reload(), disabled: loading, children: "Refresh" })] }));
}
