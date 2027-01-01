import { userJobRoleIsPm } from "../types/jobRoles";
const PM_TITLE_RE = /\b(project\s*manager|project\s*mgmt|proj\.?\s*mgr)\b|\bpm\b/i;
/** True when Settings → Your profile job title looks like a project manager. */
export function userProfileTitleIsPm(profile) {
    return PM_TITLE_RE.test(profile.title.trim());
}
export function findStaffContactByName(list, name) {
    const needle = name.trim().toLowerCase();
    if (!needle)
        return undefined;
    return list.find((c) => c.name.trim().toLowerCase() === needle);
}
export function userIsOnPmRoster(profile, roster) {
    return Boolean(findStaffContactByName(roster, profile.name));
}
/** Default ICBI PM when admin-assigned job role is PM, title is PM, or name is on the PM roster. */
export function shouldDefaultPmFromProfile(profile, roster, jobRole = "") {
    if (!profile.name.trim())
        return false;
    if (userJobRoleIsPm(jobRole))
        return true;
    return userProfileTitleIsPm(profile) || userIsOnPmRoster(profile, roster);
}
export function resolvePmEmail(profile, roster) {
    const fromProfile = profile.email.trim();
    if (fromProfile)
        return fromProfile;
    return findStaffContactByName(roster, profile.name)?.email.trim() ?? "";
}
/** PM dropdown: signed-in user first (when PM), then Settings → Project staff roster. */
export function buildIcbiPmOptions(profile, roster, jobRole = "") {
    const seen = new Set();
    const out = [];
    const add = (name, email, label, key) => {
        const trimmed = name.trim();
        if (!trimmed)
            return;
        const lower = trimmed.toLowerCase();
        if (seen.has(lower))
            return;
        seen.add(lower);
        out.push({ key, name: trimmed, email: email.trim(), label });
    };
    if (shouldDefaultPmFromProfile(profile, roster, jobRole)) {
        add(profile.name, resolvePmEmail(profile, roster), `${profile.name.trim()} (you)`, "profile");
    }
    for (const contact of roster) {
        add(contact.name, contact.email, contact.name.trim(), contact.id);
    }
    return out;
}
export function jobInfoPatchFromProfilePm(profile, roster, jobRole = "") {
    if (!shouldDefaultPmFromProfile(profile, roster, jobRole))
        return {};
    const rosterHit = findStaffContactByName(roster, profile.name);
    return {
        icbi_pm: profile.name.trim(),
        icbi_pm_email: resolvePmEmail(profile, roster),
        staff_pm_id: rosterHit?.id ?? "",
    };
}
