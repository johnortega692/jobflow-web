/** Settings sidebar sections. adminOnly tabs stay admin-only; others can be granted per user. */
export const SETTINGS_TABS = [
    { id: "profile", label: "My Profile", menuGroup: "user" },
    { id: "storage", label: "File storage", menuGroup: "user" },
    { id: "delivery", label: "Delivery" },
    { id: "users", label: "User approvals", adminOnly: true },
    { id: "completed-projects", label: "Completed projects", adminOnly: true },
    { id: "project-staff", label: "Project staff", adminOnly: true },
    { id: "vendors", label: "Vendors, architects & GCs", menuGroup: "user" },
    { id: "google", label: "Mailing Settings", adminOnly: true },
    { id: "budget", label: "Budget", adminOnly: true },
    { id: "material-prices", label: "Material prices", adminOnly: true },
    { id: "read-invoices", label: "Read invoices", adminOnly: true },
    { id: "paint-catalog", label: "Paint products & sheens", menuGroup: "user" },
    { id: "spec-sections", label: "Spec sections" },
    { id: "aha-library", label: "AHA library" },
    { id: "transmittal-categories", label: "Transmittal categories" },
    { id: "startup-checklist", label: "Startup checklist" },
    { id: "paint-vendors", label: "Paint vendors" },
    { id: "tracker-schedules", label: "Schedules" },
    { id: "work-orders", label: "Work orders" },
];
export const GRANTABLE_SETTINGS_TABS = SETTINGS_TABS.filter((tab) => !("adminOnly" in tab && tab.adminOnly) && tab.id !== "profile" && tab.id !== "storage" && tab.id !== "paint-catalog" && tab.id !== "vendors");
const GRANTABLE_ID_SET = new Set(GRANTABLE_SETTINGS_TABS.map((tab) => tab.id));
export function isGrantableSettingsTabId(value) {
    return GRANTABLE_ID_SET.has(value);
}
export function defaultGrantableSettingsTabIds() {
    return GRANTABLE_SETTINGS_TABS.map((tab) => tab.id);
}
/** Normalize a stored list. `null` means “not customized” (all grantable tabs). */
export function normalizeGrantableSettingsTabs(raw) {
    if (raw === undefined || raw === null)
        return null;
    if (!Array.isArray(raw))
        return null;
    const seen = new Set();
    const out = [];
    for (const item of raw) {
        if (typeof item !== "string" || !isGrantableSettingsTabId(item) || seen.has(item))
            continue;
        seen.add(item);
        out.push(item);
    }
    return out;
}
export function effectiveGrantableSettingsTabs(raw) {
    return normalizeGrantableSettingsTabs(raw) ?? defaultGrantableSettingsTabIds();
}
export function isSettingsTabVisible(tab, isAdmin, grantedTabs) {
    if (isAdmin)
        return true;
    if ("adminOnly" in tab && tab.adminOnly)
        return false;
    if (tab.id === "profile" || tab.id === "storage" || tab.id === "paint-catalog" || tab.id === "vendors")
        return true;
    const granted = grantedTabs ?? defaultGrantableSettingsTabIds();
    return granted.includes(tab.id);
}
export function settingsTabLabel(tabId) {
    return SETTINGS_TABS.find((tab) => tab.id === tabId)?.label ?? "Settings";
}
export function settingsMenuGroup(tab) {
    return "menuGroup" in tab && tab.menuGroup === "user" ? "user" : "admin";
}
export const SETTINGS_MENU_GROUP_META = {
    user: { label: "User", hint: "Each person can edit their own" },
    admin: { label: "Admin", hint: "Shared company settings" },
};
