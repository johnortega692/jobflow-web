/** Stored stage. The office only chooses Pending, Approved, or Rejected. */
const COR_STAGES = [
    { id: "pricing", label: "Pending" },
    { id: "with_gc", label: "Pending" },
    { id: "with_owner", label: "Pending" },
    { id: "decided", label: "Decided" },
];
/** Stored outcome. Approved as noted and Void fold into Approved and Rejected. */
const COR_OUTCOMES = [
    { id: "approved", label: "Approved" },
    { id: "approved_as_noted", label: "Approved" },
    { id: "rejected", label: "Rejected" },
    { id: "void", label: "Rejected" },
];
export const COR_SITS = [
    { id: "pending", label: "Pending" },
    { id: "approved", label: "Approved" },
    { id: "rejected", label: "Rejected" },
];
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
export function isCorStage(value) {
    return COR_STAGES.some((stage) => stage.id === value);
}
export function isCorOutcome(value) {
    return COR_OUTCOMES.some((outcome) => outcome.id === value);
}
/** The three words the office uses for where a COR sits. */
export function corSit(row) {
    if (row.outcome === "approved" || row.outcome === "approved_as_noted")
        return "approved";
    if (row.outcome === "rejected" || row.outcome === "void")
        return "rejected";
    return "pending";
}
export function corSitLabel(sit) {
    return COR_SITS.find((item) => item.id === sit)?.label ?? sit;
}
/** Shown wherever a tagged COR is still waiting on payment. */
export const COR_TAG_STATUS = "Work complete.\nWaiting on payment.";
/** Status word used on the COR log PDF and the office table. */
export function corLogStatusLabel(row) {
    const sit = corSit(row);
    if (row.isTag && sit === "pending")
        return COR_TAG_STATUS;
    return corSitLabel(sit);
}
export function corLogHours(value) {
    if (value == null)
        return "";
    const rounded = Math.round(value * 100) / 100;
    return String(rounded);
}
export function corLogMoney(value) {
    if (value == null)
        return "";
    return new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}
export function corLogShortDate(iso) {
    if (!iso)
        return "";
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
    if (!match)
        return "";
    return `${match[2]}/${match[3]}/${match[1].slice(2)}`;
}
/** COR001 from sequence 1. Numbers do not refill gaps after a delete. */
export function formatCorNumber(sequence) {
    return `COR${String(sequence).padStart(3, "0")}`;
}
export function nextCorSequence(sequences) {
    const max = sequences.reduce((highest, sequence) => Math.max(highest, sequence), 0);
    return max + 1;
}
export function draftFromRow(row) {
    return {
        description: row.description,
        area: row.area,
        amountRequested: row.amountRequested == null ? "" : row.amountRequested.toFixed(2),
        hours: row.hours == null ? "" : corLogHours(row.hours),
        dateSent: row.dateSent ?? "",
        sits: corSit(row),
        coNumber: row.coNumber,
        approvedAmount: row.approvedAmount == null ? "" : row.approvedAmount.toFixed(2),
        approvalDate: row.approvalDate ?? "",
        hideStop: Boolean(row.stopClearedAt),
    };
}
function parseMoneyField(value, label) {
    const trimmed = value.trim().replace(/[$,]/g, "");
    if (!trimmed)
        return null;
    const amount = Number(trimmed);
    if (!Number.isFinite(amount) || amount < 0 || amount > 9_999_999.99) {
        return { error: `${label} must be a dollar amount.` };
    }
    return Math.round(amount * 100) / 100;
}
function parseHoursField(value) {
    const trimmed = value.trim().replace(/,/g, "");
    if (!trimmed)
        return null;
    const hours = Number(trimmed);
    if (!Number.isFinite(hours) || hours < 0 || hours > 99_999.99) {
        return { error: "Hours must be a number." };
    }
    return Math.round(hours * 100) / 100;
}
function parseDateField(value, label) {
    const trimmed = value.trim();
    if (!trimmed)
        return null;
    if (!ISO_DATE.test(trimmed))
        return { error: `${label} must be a date.` };
    return trimmed;
}
function isError(value) {
    return Boolean(value && typeof value === "object" && "error" in value);
}
/** Office save. Pending and rejected rows cannot carry a CO number. */
export function prepareCorSave(draft, existingStopClearedAt) {
    const requested = parseMoneyField(draft.amountRequested, "Amount");
    if (isError(requested))
        return { ok: false, error: requested.error };
    const hours = parseHoursField(draft.hours);
    if (isError(hours))
        return { ok: false, error: hours.error };
    const sent = parseDateField(draft.dateSent, "Date sent");
    if (isError(sent))
        return { ok: false, error: sent.error };
    const base = {
        description: draft.description.trim(),
        area: draft.area.trim(),
        amount_requested: requested,
        hours,
        date_sent: sent,
    };
    if (draft.sits === "pending") {
        return {
            ok: true,
            fields: {
                ...base,
                where_it_sits: "pricing",
                outcome: null,
                co_number: "",
                approved_amount: null,
                approval_date: null,
                stop_cleared_at: null,
            },
        };
    }
    if (draft.sits === "rejected") {
        return {
            ok: true,
            fields: {
                ...base,
                where_it_sits: "decided",
                outcome: "rejected",
                co_number: "",
                approved_amount: null,
                approval_date: null,
                stop_cleared_at: draft.hideStop ? existingStopClearedAt ?? new Date().toISOString() : null,
            },
        };
    }
    const approved = parseMoneyField(draft.approvedAmount, "Approved amount");
    if (isError(approved))
        return { ok: false, error: approved.error };
    const approvalDate = parseDateField(draft.approvalDate, "Approval date");
    if (isError(approvalDate))
        return { ok: false, error: approvalDate.error };
    return {
        ok: true,
        fields: {
            ...base,
            where_it_sits: "decided",
            outcome: "approved",
            co_number: draft.coNumber.trim(),
            approved_amount: approved,
            approval_date: approvalDate,
            stop_cleared_at: null,
        },
    };
}
/**
 * Status Field Tools shows for a COR. A cleared rejection drops off the list.
 * The amount is never part of this.
 */
export function fieldChangeKind(row) {
    if (row.outcome === "approved" || row.outcome === "approved_as_noted")
        return "approved";
    if (row.outcome === "rejected" || row.outcome === "void")
        return row.stopClearedAt ? null : "rejected";
    return "pending";
}
