import { companyJobFilenamePrefix, companySpecSubmittalFilename, sanitizeFilenamePart } from "./sdsPacketPresets.js";
import { normalizeTransmittalNumber } from "./transmittalNumber.js";
import { IRONWOOD_SHORT_COMPANY_NAME } from "./displayCompanyName.js";
/** Prefer job number over job name for download filenames (orders, RFI, etc.). */
export function projectFilenamePart(jobName, jobNumber, fallback = "Project") {
    return sanitizeFilenamePart(jobNumber.trim() || jobName.trim() || fallback);
}
export function pdfTitleFromFilename(filename) {
    return filename.replace(/\.pdf$/i, "");
}
export function transmittalFilename(jobName, jobNumber, transmittalNumber) {
    const projectPart = companyJobFilenamePrefix(jobNumber, jobName) || "Project";
    const numPart = sanitizeFilenamePart(normalizeTransmittalNumber(transmittalNumber));
    return `${projectPart} - Transmittal ${numPart}.pdf`;
}
/** Company format: `ICBI - 1151 - Crusoe 2nd Floor - 001 Rev 1 - 09 91 23 - Interior Painting.pdf` */
export function paintSubmittalFilename(jobName, jobNumber, submittalNumber, _submittalType, specSection, revisionNumber = 0) {
    const base = companySpecSubmittalFilename(submittalNumber, specSection ?? "", revisionNumber);
    const prefix = companyJobFilenamePrefix(jobNumber, jobName);
    return `${IRONWOOD_SHORT_COMPANY_NAME} - ${prefix ? `${prefix} - ${base}` : base}`;
}
/** Company format: `ICBI - 1151 - Crusoe 2nd Floor - 002 Rev 1 - 09 72 00 - Wall Coverings.pdf` */
export function wallcoveringSubmittalFilename(jobName, jobNumber, submittalNumber, _submittalType, specSection, revisionNumber = 0) {
    const base = companySpecSubmittalFilename(submittalNumber, specSection ?? "", revisionNumber);
    const prefix = companyJobFilenamePrefix(jobNumber, jobName);
    return `${IRONWOOD_SHORT_COMPANY_NAME} - ${prefix ? `${prefix} - ${base}` : base}`;
}
const RFI_SUBJECT_MAX = 50;
/** Hyphenated subject, at most 50 characters, cut on the last whole word. */
function rfiSubjectSlug(subject) {
    const words = subject
        .replace(/[\u2010-\u2015]/g, " ")
        .replace(/[\\/:*?"<>|]/g, " ")
        .split(/[^\p{L}\p{N}]+/u)
        .map((word) => word.trim())
        .filter(Boolean);
    let description = "";
    for (const word of words) {
        const next = description ? `${description}-${word}` : word;
        if (next.length > RFI_SUBJECT_MAX) {
            if (!description)
                return word.slice(0, RFI_SUBJECT_MAX);
            break;
        }
        description = next;
    }
    return description;
}
/** `RFI-003_Exterior-Existing-Plaster-Condition-Finish-Surface.pdf` */
export function rfiFilename(rfiNumber, subject) {
    const digits = rfiNumber.replace(/\D/g, "");
    const parsed = digits ? Number.parseInt(digits, 10) : Number.NaN;
    const numberPart = Number.isFinite(parsed) ? String(parsed).padStart(3, "0") : "000";
    const description = rfiSubjectSlug(subject ?? "");
    return description ? `RFI-${numberPart}_${description}.pdf` : `RFI-${numberPart}.pdf`;
}
export function wallcoveringOrderFormFilename(jobName, jobNumber, poNumber) {
    const projectPart = projectFilenamePart(jobName, jobNumber);
    const po = sanitizeFilenamePart((poNumber ?? "").replace(/^PO[-#]?\s*/i, "").trim());
    return po
        ? `${projectPart}_Wallcovering_Order_${po}.pdf`
        : `${projectPart}_Wallcovering_Order_Form.pdf`;
}
/** Company format: `ICBI - 001 Rev 1 - 06 60 00 - Plastic Fabrications (FRP).pdf` */
export function frpSubmittalFilename(_jobName, _jobNumber, submittalNumber, specSection, revisionNumber = 0) {
    return `${IRONWOOD_SHORT_COMPANY_NAME} - ${companySpecSubmittalFilename(submittalNumber, specSection ?? "", revisionNumber)}`;
}
export function frpOrderFormFilename(jobName, jobNumber, poNumber) {
    const projectPart = projectFilenamePart(jobName, jobNumber);
    const po = sanitizeFilenamePart((poNumber ?? "").replace(/^PO[-#]?\s*/i, "").trim());
    return po ? `${projectPart}_FRP_Order_${po}.pdf` : `${projectPart}_FRP_Order_Form.pdf`;
}
export function trackOrderFormFilename(jobName, jobNumber, poNumber) {
    const projectPart = projectFilenamePart(jobName, jobNumber);
    const po = sanitizeFilenamePart((poNumber ?? "").replace(/^PO[-#]?\s*/i, "").trim());
    return po
        ? `${projectPart}_FWP_Order_${po}.pdf`
        : `${projectPart}_Stretched_Fabric_Track.pdf`;
}
export function budgetPdfJobTitle(jobNumber, jobName) {
    const num = jobNumber.trim();
    const name = jobName.trim();
    if (num && name)
        return `${num} - ${name}`;
    return name || num || "Project";
}
export function budgetPdfFilename(jobName, jobNumber) {
    return `${projectFilenamePart(jobName, jobNumber)}_Budget.pdf`;
}
export function budgetHoursPdfFilename(jobName, jobNumber) {
    return `${projectFilenamePart(jobName, jobNumber)}_Budget_Hours.pdf`;
}
export function weeklyHoursPdfFilename(jobName, jobNumber) {
    return `${projectFilenamePart(jobName, jobNumber)} - Weekly hours.pdf`;
}
export function whatIfWeeklyHoursPdfFilename(jobName, jobNumber) {
    return `${projectFilenamePart(jobName, jobNumber)} - What-if weekly hours.pdf`;
}
export function procurementLogFilename(jobName, jobNumber, d = new Date()) {
    const datePart = `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${d.getFullYear()}`;
    const num = sanitizeFilenamePart(jobNumber.trim() || "Job");
    const name = sanitizeFilenamePart(jobName.trim() || jobNumber.trim() || "Project");
    return `${num} ${name} - Procurement Log ${datePart}.pdf`;
}
export { companySpecSubmittalFilename, sdsPacketFilename } from "./sdsPacketPresets.js";
