import { icbiForemanPatch } from "./jobInfo";
import { loadOrgSettingsBlob, saveOrgSettingsPatch } from "./orgSettings";
export function emptyStaffContact() {
    return { id: crypto.randomUUID(), name: "", email: "" };
}
export function normalizeStaffContacts(raw) {
    if (!Array.isArray(raw))
        return [];
    return raw
        .map((row) => {
        if (!row || typeof row !== "object")
            return null;
        const o = row;
        const name = String(o.name ?? "").trim();
        const email = String(o.email ?? "").trim();
        if (!name && !email)
            return null;
        const id = String(o.id ?? "").trim() || crypto.randomUUID();
        return { id, name, email };
    })
        .filter((c) => c !== null);
}
export function defaultProjectStaffSettings() {
    return { project_staff_pms: [] };
}
export function normalizeProjectStaffSettings(raw) {
    return {
        project_staff_pms: normalizeStaffContacts(raw.project_staff_pms),
    };
}
export async function loadProjectStaffSettings() {
    const org = await loadOrgSettingsBlob();
    return normalizeProjectStaffSettings(org);
}
export async function saveProjectStaffSettings(settings, userId) {
    return saveOrgSettingsPatch({
        project_staff_pms: settings.project_staff_pms.filter((c) => c.name.trim() || c.email.trim()),
    }, userId);
}
export function staffContactLabel(contact) {
    const name = contact.name.trim();
    const email = contact.email.trim();
    if (name && email)
        return `${name} (${email})`;
    return name || email;
}
/** Unique non-empty names from a project staff roster list. */
export function staffContactNames(contacts) {
    return [...new Set(contacts.map((c) => c.name.trim()).filter(Boolean))];
}
export function findStaffContact(list, id) {
    if (!id)
        return undefined;
    return list.find((c) => c.id === id);
}
/** Apply roster selection to job info fields used across JobFlow. */
export function jobInfoPatchFromStaffSelection(superContact, foremanContact, pmContact) {
    const patch = {};
    if (superContact) {
        patch.staff_super_id = superContact.id;
        patch.field_request_super = superContact.name.trim();
        patch.icbi_super_email = superContact.email.trim();
    }
    if (foremanContact) {
        Object.assign(patch, icbiForemanPatch([
            {
                id: foremanContact.id,
                name: foremanContact.name.trim(),
                email: foremanContact.email.trim(),
            },
        ]));
    }
    if (pmContact) {
        patch.staff_pm_id = pmContact.id;
        patch.icbi_pm = pmContact.name.trim();
        patch.icbi_pm_email = pmContact.email.trim();
    }
    return patch;
}
