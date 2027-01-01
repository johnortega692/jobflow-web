import { defaultJobInfo } from "../types/jobInfo.js";
import { applyTransmittalContractNumber, mergeActiveTransmittalNumber, } from "./transmittalPerContract.js";
import { gcCompanyName } from "./gcCompanyName.js";
function str(v) {
    return typeof v === "string" ? v : v == null ? "" : String(v);
}
export function parseGcFloorSupers(value) {
    if (!Array.isArray(value))
        return [];
    const rows = [];
    for (const item of value) {
        if (!item || typeof item !== "object")
            continue;
        const area = str(item.area).trim();
        const name = str(item.name).trim();
        const phone = str(item.phone).trim();
        const email = str(item.email).trim();
        if (!area && !name && !phone && !email)
            continue;
        rows.push({ area, name, phone, email });
    }
    return rows;
}
/** Extra GC people saved beside the first PM, estimator, or PE. Blank rows are dropped. */
export function parseGcExtraPeople(value) {
    if (!Array.isArray(value))
        return [];
    const rows = [];
    for (const item of value) {
        if (!item || typeof item !== "object")
            continue;
        const name = str(item.name).trim();
        const phone = str(item.phone).trim();
        const email = str(item.email).trim();
        if (!name && !phone && !email)
            continue;
        rows.push({ name, phone, email });
    }
    return rows;
}
/** Foremen saved on the project, or the older single foreman fields when the list is empty. */
export function parseIcbiForemen(value, legacy) {
    const rows = [];
    if (Array.isArray(value)) {
        for (const item of value) {
            if (!item || typeof item !== "object")
                continue;
            const name = str(item.name).trim();
            const email = str(item.email).trim();
            const id = str(item.id).trim();
            if (!name && !email)
                continue;
            rows.push({ id, name, email });
        }
    }
    if (!rows.length) {
        const name = legacy?.name?.trim() ?? "";
        const email = legacy?.email?.trim() ?? "";
        if (name || email)
            rows.push({ id: legacy?.id?.trim() ?? "", name, email });
    }
    return rows;
}
/** Write the foreman list and keep the single name, email, and id fields in step with it. */
export function icbiForemanPatch(foremen) {
    const clean = foremen
        .map((foreman) => ({
        id: foreman.id.trim(),
        name: foreman.name.trim(),
        email: foreman.email.trim(),
    }))
        .filter((foreman) => foreman.name || foreman.email);
    const first = clean[0];
    return {
        icbi_foremen: clean,
        icbi_foreman: clean.map((foreman) => foreman.name).filter(Boolean).join(", "),
        icbi_foreman_email: clean.map((foreman) => foreman.email).filter(Boolean).join(", "),
        staff_foreman_id: first?.id ?? "",
    };
}
export function gcFloorSuperLabel(row, index) {
    const area = row.area.trim();
    return area ? `Super · ${area}` : `Super ${index + 2}`;
}
/** Day of month 1–31 for Billing Due; accepts bare day or a legacy full date. */
export function normalizeBillingDueDay(raw) {
    const s = str(raw).trim();
    if (!s)
        return "";
    if (/^\d{1,2}$/.test(s)) {
        const n = Number(s);
        if (n >= 1 && n <= 31)
            return String(n);
        return "";
    }
    const iso = s.match(/^\d{4}-\d{2}-(\d{2})/);
    if (iso) {
        const n = Number(iso[1]);
        if (n >= 1 && n <= 31)
            return String(n);
    }
    const slash = s.match(/\/(\d{1,2})(?:\D|$)/);
    if (slash) {
        const n = Number(slash[1]);
        if (n >= 1 && n <= 31)
            return String(n);
    }
    return "";
}
/** Display label for billing due day, e.g. "15th". */
export function billingDueDayLabel(day) {
    const n = Number(normalizeBillingDueDay(day));
    if (!n)
        return "";
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13)
        return `${n}th`;
    switch (n % 10) {
        case 1:
            return `${n}st`;
        case 2:
            return `${n}nd`;
        case 3:
            return `${n}rd`;
        default:
            return `${n}th`;
    }
}
/** Parse job_info from projects.data, seeded from top-level columns when empty. */
export function normalizeJobInfo(raw, project) {
    const base = defaultJobInfo();
    const o = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    const info = {
        ...base,
        job_date: str(o.job_date),
        job_city: str(o.job_city),
        job_zip: str(o.job_zip),
        job_county: str(o.job_county),
        job_type: str(o.job_type) || base.job_type,
        job_cost_type: str(o.job_cost_type) || base.job_cost_type,
        contract_amount: str(o.contract_amount),
        start_date: str(o.start_date),
        end_date: str(o.end_date),
        first_furnishing_date: str(o.first_furnishing_date),
        billing_due_day: normalizeBillingDueDay(o.billing_due_day ?? o.billing_due_date),
        public_works: Boolean(o.public_works),
        scope_of_out_work: str(o.scope_of_out_work),
        project_description: str(o.project_description),
        gc_address: str(o.gc_address),
        gc_office_phone: str(o.gc_office_phone),
        gc_fax: str(o.gc_fax),
        gc_job_number: str(o.gc_job_number),
        gc_pm: str(o.gc_pm),
        gc_pm_phone: str(o.gc_pm_phone),
        gc_pm_email: str(o.gc_pm_email),
        gc_extra_pms: parseGcExtraPeople(o.gc_extra_pms),
        gc_superintendent: str(o.gc_superintendent) || base.gc_superintendent,
        gc_super_phone: str(o.gc_super_phone),
        gc_super_email: str(o.gc_super_email),
        gc_floor_supers: parseGcFloorSupers(o.gc_floor_supers),
        gc_estimator: str(o.gc_estimator),
        gc_estimator_phone: str(o.gc_estimator_phone),
        gc_estimator_email: str(o.gc_estimator_email),
        gc_extra_estimators: parseGcExtraPeople(o.gc_extra_estimators),
        gc_engineer: str(o.gc_engineer),
        gc_engineer_phone: str(o.gc_engineer_phone),
        gc_engineer_email: str(o.gc_engineer_email),
        gc_extra_engineers: parseGcExtraPeople(o.gc_extra_engineers),
        owner_address: str(o.owner_address),
        owner_city_state_zip: str(o.owner_city_state_zip),
        owner_contact: str(o.owner_contact),
        owner_phone: str(o.owner_phone),
        architect_address: str(o.architect_address),
        architect_city_state_zip: str(o.architect_city_state_zip),
        architect_contact: str(o.architect_contact),
        architect_phone: str(o.architect_phone),
        drawings: str(o.drawings),
        icbi_estimator: str(o.icbi_estimator),
        icbi_pm: str(o.icbi_pm),
        icbi_pm_email: str(o.icbi_pm_email),
        icbi_engineer: str(o.icbi_engineer),
        ...icbiForemanPatch(parseIcbiForemen(o.icbi_foremen, {
            id: str(o.staff_foreman_id),
            name: str(o.icbi_foreman),
            email: str(o.icbi_foreman_email),
        })),
        icbi_team: str(o.icbi_team),
        icbi_super_email: str(o.icbi_super_email),
        icbi_is_gc: Boolean(o.icbi_is_gc),
        field_request_pm: str(o.field_request_pm),
        field_request_super: str(o.field_request_super),
        staff_super_id: str(o.staff_super_id),
        staff_foreman_id: str(o.staff_foreman_id),
        staff_pm_id: str(o.staff_pm_id),
        has_wallcovering: Boolean(o.has_wallcovering),
        wc_job_number: str(o.wc_job_number),
        wc_job_name: str(o.wc_job_name),
        wc_contract_amount: str(o.wc_contract_amount),
        has_frp: Boolean(o.has_frp),
        frp_job_number: str(o.frp_job_number),
        frp_job_name: str(o.frp_job_name),
        frp_contract_amount: str(o.frp_contract_amount),
        has_track: Boolean(o.has_track),
        track_job_number: str(o.track_job_number),
        track_job_name: str(o.track_job_name),
        track_contract_amount: str(o.track_contract_amount),
        sample_share_url: str(o.sample_share_url).trim(),
        extra_work_sign_emails: emailList(o.extra_work_sign_emails),
    };
    if (!info.job_city && !info.job_zip && project.job_address2?.trim()) {
        info.job_city = project.job_address2.trim();
    }
    if (!info.icbi_pm.trim() && info.field_request_pm.trim()) {
        info.icbi_pm = info.field_request_pm.trim();
    }
    return info;
}
/** ICBI PM — Job setup → ICBI Info (Field Tools orders, field dashboard). */
export function icbiProjectManager(info) {
    if (!info)
        return "";
    return info.icbi_pm.trim() || info.field_request_pm.trim();
}
/** ICBI PM email for Field Tools order CC. */
export function icbiPmEmail(info) {
    return info?.icbi_pm_email?.trim() ?? "";
}
const SIGN_EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
function emailList(value) {
    if (!Array.isArray(value))
        return [];
    const seen = new Set();
    const out = [];
    for (const item of value) {
        const email = String(item ?? "").trim().toLowerCase();
        if (!SIGN_EMAIL_RE.test(email) || seen.has(email))
            continue;
        seen.add(email);
        out.push(email);
    }
    return out;
}
/** Job contacts that can be copied onto an extra work signature email. */
export function extraWorkSignatureContacts(info) {
    if (!info)
        return [];
    const rows = [
        ["GC PM", info.gc_pm, info.gc_pm_email],
        ...(info.gc_extra_pms ?? []).map((row) => ["GC PM", row.name, row.email]),
        ["GC superintendent", info.gc_superintendent, info.gc_super_email],
        ...(info.gc_floor_supers ?? []).map((row, index) => [gcFloorSuperLabel(row, index), row.name, row.email ?? ""]),
        ["GC estimator", info.gc_estimator, info.gc_estimator_email ?? ""],
        ...(info.gc_extra_estimators ?? []).map((row) => ["GC estimator", row.name, row.email]),
        ["GC PE", info.gc_engineer, info.gc_engineer_email ?? ""],
        ...(info.gc_extra_engineers ?? []).map((row) => ["GC PE", row.name, row.email]),
        ["Project manager", info.icbi_pm, info.icbi_pm_email],
        ["Superintendent", info.field_request_super, info.icbi_super_email],
        ...projectForemanContacts(info).map((foreman) => ["Foreman", foreman.name, foreman.email]),
    ];
    const seen = new Set();
    const out = [];
    for (const [role, name, email] of rows) {
        const clean = email.trim().toLowerCase();
        if (!SIGN_EMAIL_RE.test(clean) || seen.has(clean))
            continue;
        seen.add(clean);
        const who = name.trim();
        out.push({ label: who ? `${role} · ${who}` : role, email: clean });
    }
    return out;
}
/** Internal trade / division. Prefers Job Info, then legacy Material Tracker Team. */
export function projectTeamName(info, tracker) {
    return info?.icbi_team?.trim() || tracker?.creativeTeam?.trim() || "";
}
/** Prefill Job Info Team from the old Material Tracker field when Team is empty. */
export function seedJobInfoTeamFromTracker(info, creativeTeam) {
    if (info.icbi_team.trim())
        return info;
    const team = creativeTeam.trim();
    return team ? { ...info, icbi_team: team } : info;
}
/** Copy ICBI fields into legacy field_request_* keys before persisting. */
export function syncLegacyFieldOrderFields(info) {
    const pm = icbiProjectManager(info);
    const superName = icbiSuperintendent(info);
    return {
        ...info,
        gc_floor_supers: parseGcFloorSupers(info.gc_floor_supers),
        gc_extra_pms: parseGcExtraPeople(info.gc_extra_pms),
        gc_extra_estimators: parseGcExtraPeople(info.gc_extra_estimators),
        gc_extra_engineers: parseGcExtraPeople(info.gc_extra_engineers),
        icbi_pm: pm,
        field_request_pm: pm,
        field_request_super: superName,
    };
}
export function jobCityZipCountyLine(info) {
    return [info.job_city.trim(), info.job_zip.trim(), info.job_county.trim()].filter(Boolean).join(", ");
}
/** Street + city/zip/county (falls back to projects.job_address2). */
export function jobFullAddressLines(project, info) {
    const street = (project.job_address ?? "").trim();
    const cityLine = jobCityZipCountyLine(info) || (project.job_address2 ?? "").trim();
    return [street, cityLine].filter(Boolean);
}
export function jobFullAddressOneLine(project, info) {
    return jobFullAddressLines(project, info).join(", ");
}
/** Architect street + city/state/zip from Job Setup. */
export function jobArchitectAddressOneLine(info) {
    return [info.architect_address.trim(), info.architect_city_state_zip.trim()].filter(Boolean).join(", ");
}
/** Specifier line for material order PDFs: name, then the Job Setup address. */
export function specifierNameWithAddress(name, info) {
    const architect = name.trim();
    const address = jobArchitectAddressOneLine(info);
    if (architect && address)
        return `${architect} - ${address}`;
    return architect || address;
}
export function projectPrintInfo(project, info) {
    const [street = "", cityLine = ""] = jobFullAddressLines(project, info);
    return {
        job_number: project.job_number,
        job_name: project.job_name,
        job_address: street,
        job_address_line2: cityLine,
    };
}
export function projectHasWallcovering(info) {
    return Boolean(info.has_wallcovering);
}
/** Foremen assigned on the project, including a legacy single foreman. */
export function projectForemanContacts(info) {
    const list = info?.icbi_foremen ?? [];
    if (list.length)
        return list;
    const name = info?.icbi_foreman?.trim() ?? "";
    const email = info?.icbi_foreman_email?.trim() ?? "";
    if (!name && !email)
        return [];
    return [{ id: info?.staff_foreman_id?.trim() ?? "", name, email }];
}
/** Per-project foreman notification CC (Job setup → ICBI foreman email). */
export function projectForemanEmail(info) {
    return projectForemanContacts(info).map((foreman) => foreman.email.trim()).filter(Boolean).join(", ");
}
/** ICBI / Field Tools superintendent — not the GC's superintendent in GC Info. */
export function icbiSuperintendent(info) {
    return info?.field_request_super?.trim() ?? "";
}
/** GC people on Job Info who can be the transmittal Attn. */
export function gcAttnChoices(info) {
    if (!info)
        return [];
    const superintendent = gcSuperintendentContact(info);
    const usedRoles = new Set();
    const takeRole = (role) => {
        if (!usedRoles.has(role)) {
            usedRoles.add(role);
            return role;
        }
        let n = 2;
        while (usedRoles.has(`${role} (${n})`))
            n += 1;
        const next = `${role} (${n})`;
        usedRoles.add(next);
        return next;
    };
    const rows = [
        { role: takeRole("PM"), name: info.gc_pm.trim(), phone: info.gc_pm_phone.trim() },
        ...(info.gc_extra_pms ?? []).map((row) => ({
            role: takeRole("PM"),
            name: row.name.trim(),
            phone: row.phone.trim(),
        })),
        { role: takeRole("Super"), name: superintendent.name, phone: superintendent.phone },
        ...(info.gc_floor_supers ?? []).map((row, index) => ({
            role: takeRole(gcFloorSuperLabel(row, index)),
            name: row.name.trim(),
            phone: row.phone.trim(),
        })),
        { role: takeRole("Estimator"), name: info.gc_estimator.trim(), phone: info.gc_estimator_phone?.trim() ?? "" },
        ...(info.gc_extra_estimators ?? []).map((row) => ({
            role: takeRole("Estimator"),
            name: row.name.trim(),
            phone: row.phone.trim(),
        })),
        { role: takeRole("PE"), name: info.gc_engineer.trim(), phone: info.gc_engineer_phone?.trim() ?? "" },
        ...(info.gc_extra_engineers ?? []).map((row) => ({
            role: takeRole("PE"),
            name: row.name.trim(),
            phone: row.phone.trim(),
        })),
    ];
    return rows.filter((row) => row.name);
}
/** GC superintendent from Job setup → GC Info (name + phone for field view). */
export function gcSuperintendentContact(info) {
    const raw = info?.gc_superintendent?.trim() ?? "";
    const name = raw && raw.toLowerCase() !== "tbd" ? raw : "";
    const phone = info?.gc_super_phone?.trim() ?? "";
    return { name, phone };
}
export function formatGcSuperFieldDisplay(contact) {
    if (contact.name && contact.phone)
        return `${contact.name} · ${contact.phone}`;
    return contact.name || contact.phone;
}
/** GC superintendent email from Job setup → GC Info. */
export function gcSuperEmail(info) {
    return info?.gc_super_email?.trim() ?? "";
}
export function icbiSuperEmail(info) {
    return info?.icbi_super_email?.trim() ?? "";
}
/** Unique ICBI super + foreman CC addresses across projects (digests, reminders). */
export function collectProjectIcbiStaffCc(projects) {
    const emails = new Set();
    for (const project of projects) {
        const superEmail = icbiSuperEmail(project.jobInfo);
        if (superEmail)
            emails.add(superEmail);
        for (const foreman of projectForemanContacts(project.jobInfo)) {
            const email = foreman.email.trim();
            if (email)
                emails.add(email);
        }
    }
    return [...emails];
}
/** @deprecated Use collectProjectIcbiStaffCc */
export function collectProjectForemanCc(projects) {
    return collectProjectIcbiStaffCc(projects);
}
/** Paint tracker / vendor emails: PM from job setup, CC super + foreman on that job. */
export function resolveProjectPaintNotificationRecipients(project, profileFallback) {
    const primaryEmail = icbiPmEmail(project.jobInfo) || profileFallback?.email?.trim() || "";
    if (!primaryEmail)
        return null;
    const primaryName = icbiProjectManager(project.jobInfo) || profileFallback?.name?.trim() || "PM";
    return {
        primaryEmail,
        primaryName,
        cc: collectProjectIcbiStaffCc([project]),
    };
}
export const TRANSMITTAL_CONTRACT_LABELS = {
    paint: "Paint",
    wallcovering: "Wallcovering",
    frp: "FRP",
    track: "Track",
};
function tradeJobNumber(primary, override) {
    return override.trim() || primary.trim();
}
export function wcTrackerJobNumber(project) {
    return tradeJobNumber(project.job_number, project.jobInfo.wc_job_number);
}
/** Job name used on the Wallcovering Tracker sheet. */
export function wcTrackerJobName(project) {
    return tradeJobNumber(project.job_name, project.jobInfo.wc_job_name);
}
export function frpJobNumber(project) {
    return tradeJobNumber(project.job_number, project.jobInfo.frp_job_number);
}
export function frpJobName(project) {
    return tradeJobNumber(project.job_name, project.jobInfo.frp_job_name);
}
export function trackJobNumber(project) {
    return tradeJobNumber(project.job_number, project.jobInfo.track_job_number);
}
export function trackJobName(project) {
    return tradeJobNumber(project.job_name, project.jobInfo.track_job_name);
}
export function projectHasFrp(info) {
    return Boolean(info.has_frp);
}
export function projectHasTrack(info) {
    return Boolean(info.has_track);
}
function tradeJobLabel(num, name) {
    if (num && name)
        return `${num} · ${name}`;
    return num || name || "—";
}
/** Manpower Cal job row label: `job_number job_name` (space-separated). */
export function manpowerJobDisplayName(jobNumber, jobName) {
    return [jobNumber.trim(), jobName.trim()].filter(Boolean).join(" ").trim();
}
function tradeIdentity(project, contract) {
    const ids = transmittalPrintInfo(project, contract);
    const jobNumber = ids.job_number.trim();
    const jobName = ids.job_name.trim();
    if (!jobNumber && !jobName)
        return null;
    return {
        contract,
        contractLabel: TRANSMITTAL_CONTRACT_LABELS[contract],
        jobNumber,
        jobName,
        manpowerName: manpowerJobDisplayName(jobNumber, jobName),
    };
}
/** Distinct trade job identities for Field Tools, Manpower, and PO lookup (deduped by job #). */
export function projectTradeJobIdentities(project) {
    const candidates = [];
    const paint = tradeIdentity(project, "paint");
    if (paint)
        candidates.push(paint);
    if (projectHasWallcovering(project.jobInfo)) {
        const wc = tradeIdentity(project, "wallcovering");
        if (wc)
            candidates.push(wc);
    }
    if (projectHasFrp(project.jobInfo)) {
        const frp = tradeIdentity(project, "frp");
        if (frp)
            candidates.push(frp);
    }
    if (projectHasTrack(project.jobInfo)) {
        const track = tradeIdentity(project, "track");
        if (track)
            candidates.push(track);
    }
    const seen = new Set();
    const out = [];
    for (const item of candidates) {
        const key = item.jobNumber.toLowerCase();
        if (!key || seen.has(key))
            continue;
        seen.add(key);
        out.push(item);
    }
    return out;
}
export function frpJobLabel(project) {
    return tradeJobLabel(frpJobNumber(project), frpJobName(project));
}
export function trackJobLabel(project) {
    return tradeJobLabel(trackJobNumber(project), trackJobName(project));
}
export function paintTrackerJobLabel(project) {
    return tradeJobLabel(project.job_number.trim(), project.job_name.trim());
}
export function wcTrackerJobLabel(project) {
    return tradeJobLabel(wcTrackerJobNumber(project), wcTrackerJobName(project));
}
function hasDistinctTradeContract(project, enabled, jobNumber, jobName) {
    if (!enabled)
        return false;
    return jobNumber !== project.job_number.trim() || jobName !== project.job_name.trim();
}
/** True when WC job # or name differs from the primary paint contract. */
export function hasDistinctWcContract(project) {
    return hasDistinctTradeContract(project, projectHasWallcovering(project.jobInfo), wcTrackerJobNumber(project), wcTrackerJobName(project));
}
export function hasDistinctFrpContract(project) {
    return hasDistinctTradeContract(project, projectHasFrp(project.jobInfo), frpJobNumber(project), frpJobName(project));
}
export function hasDistinctTrackContract(project) {
    return hasDistinctTradeContract(project, projectHasTrack(project.jobInfo), trackJobNumber(project), trackJobName(project));
}
export function availableTransmittalContracts(project) {
    const contracts = ["paint"];
    if (hasDistinctWcContract(project))
        contracts.push("wallcovering");
    if (hasDistinctFrpContract(project))
        contracts.push("frp");
    if (hasDistinctTrackContract(project))
        contracts.push("track");
    return contracts;
}
export function hasTransmittalContractSwitch(project) {
    return availableTransmittalContracts(project).length > 1;
}
export function coerceTransmittalContract(project, raw) {
    const contract = normalizeTransmittalContract(raw);
    const available = availableTransmittalContracts(project);
    return available.includes(contract) ? contract : "paint";
}
export function applyTransmittalContractIfDistinct(project, transmittal, contract) {
    if (!hasTransmittalContractSwitch(project))
        return transmittal;
    if (!availableTransmittalContracts(project).includes(contract))
        return transmittal;
    const stored = mergeActiveTransmittalNumber(transmittal);
    return applyTransmittalContractNumber(stored, contract);
}
function tradePrintInfo(project, info, num, name) {
    const base = projectPrintInfo(project, info);
    return { ...base, job_number: num, job_name: name };
}
/** Print header for wallcovering submittals and order forms (uses WC contract when set). */
export function wcPrintInfo(project, info) {
    return tradePrintInfo(project, info, wcTrackerJobNumber({ job_number: project.job_number, jobInfo: info }), wcTrackerJobName({ job_name: project.job_name, jobInfo: info }));
}
export function frpPrintInfo(project, info) {
    return tradePrintInfo(project, info, frpJobNumber({ job_number: project.job_number, jobInfo: info }), frpJobName({ job_name: project.job_name, jobInfo: info }));
}
export function trackPrintInfo(project, info) {
    return tradePrintInfo(project, info, trackJobNumber({ job_number: project.job_number, jobInfo: info }), trackJobName({ job_name: project.job_name, jobInfo: info }));
}
export function transmittalPrintInfo(project, contract) {
    switch (contract) {
        case "wallcovering":
            return { job_number: wcTrackerJobNumber(project), job_name: wcTrackerJobName(project) };
        case "frp":
            return { job_number: frpJobNumber(project), job_name: frpJobName(project) };
        case "track":
            return { job_number: trackJobNumber(project), job_name: trackJobName(project) };
        default:
            return { job_number: project.job_number.trim(), job_name: project.job_name.trim() };
    }
}
/** Contract amount for a trade (falls back to primary paint contract_amount). */
export function contractAmountForTrade(info, contract) {
    const primary = info.contract_amount.trim();
    switch (contract) {
        case "wallcovering":
            return info.wc_contract_amount.trim() || primary;
        case "frp":
            return info.frp_contract_amount.trim() || primary;
        case "track":
            return info.track_contract_amount.trim() || primary;
        default:
            return primary;
    }
}
/** Job name and contract amount for Budget Maker (from Dashboard / Job setup). */
export function budgetProfileValues(project, contract) {
    const ids = transmittalPrintInfo(project, contract);
    return {
        jobName: ids.job_name || ids.job_number,
        grandTotal: contractAmountForTrade(project.jobInfo, contract),
    };
}
export function normalizeTransmittalContract(raw) {
    if (raw === "wallcovering" || raw === "frp" || raw === "track")
        return raw;
    return "paint";
}
/** Full print header (address + contract job # / name) for PDFs and forms. */
export function projectPrintInfoForContract(project, contract) {
    return {
        ...projectPrintInfo(project, project.jobInfo),
        ...transmittalPrintInfo(project, contract),
    };
}
export function gcAddressBlock(_contractor, info) {
    return info.gc_address.trim();
}
export function applyJobInfoToTransmittal(data, contractor, info) {
    const gcName = gcCompanyName(contractor);
    return {
        ...data,
        to_name: data.to_name.trim() || info.gc_pm.trim(),
        gc_name: gcCompanyName(data.gc_name) || gcName,
        to_address: data.to_address.trim() || info.gc_address.trim(),
        to_phone: data.to_phone.trim() || info.gc_office_phone.trim(),
    };
}
function gcSuperNameForForms(info) {
    return gcSuperintendentContact(info).name;
}
/** Pre-fill empty RFI header fields from Job setup → GC Info. */
export function applyJobInfoToRfi(form, contractor, info) {
    const gcName = gcCompanyName(contractor);
    const gcPm = info.gc_pm.trim();
    const gcSuper = gcSuperNameForForms(info);
    return {
        ...form,
        to_name: form.to_name.trim() || gcName,
        attn_name: form.attn_name.trim() || gcPm || gcSuper,
        drawing_ref: form.drawing_ref.trim() || info.drawings.trim(),
    };
}
export function parseProjectDataBlob(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return {};
    return raw;
}
