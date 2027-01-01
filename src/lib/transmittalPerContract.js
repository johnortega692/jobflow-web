import { nextTransmittalNumber, normalizeTransmittalNumber } from "./transmittalNumber.js";
import { emptyEnclosure } from "../types/tradeDocuments.js";
const CONTRACT_KEYS = ["paint", "wallcovering", "frp", "track"];
export function parseTransmittalNumbers(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return {};
    const o = raw;
    const out = {};
    for (const key of CONTRACT_KEYS) {
        const value = o[key];
        if (typeof value === "string" && value.trim()) {
            out[key] = normalizeTransmittalNumber(value);
        }
    }
    return out;
}
export function resolveTransmittalNumberForContract(data, contract) {
    const fromMap = data.transmittal_numbers?.[contract];
    if (fromMap)
        return normalizeTransmittalNumber(fromMap);
    const hasAnyStored = data.transmittal_numbers && Object.keys(data.transmittal_numbers).length > 0;
    if (!hasAnyStored || contract === "paint") {
        return normalizeTransmittalNumber(data.transmittal_number);
    }
    return "TR-001";
}
/** Migrate legacy single `transmittal_number` and sync active contract field on read. */
export function normalizeTransmittalNumbersOnRead(raw, contract) {
    let transmittal_numbers = parseTransmittalNumbers(raw.transmittal_numbers);
    const legacy = normalizeTransmittalNumber(raw.transmittal_number);
    if (!transmittal_numbers.paint && legacy) {
        transmittal_numbers = { ...transmittal_numbers, paint: legacy };
    }
    const transmittal_number = resolveTransmittalNumberForContract({ transmittal_number: legacy, transmittal_numbers, contract }, contract);
    return { transmittal_number, transmittal_numbers };
}
/** Persist the active contract tab's transmittal # into `transmittal_numbers`. */
export function mergeActiveTransmittalNumber(draft) {
    const num = normalizeTransmittalNumber(draft.transmittal_number);
    return {
        ...draft,
        transmittal_number: num,
        transmittal_numbers: {
            ...draft.transmittal_numbers,
            [draft.contract]: num,
        },
    };
}
export function applyTransmittalContractNumber(draft, contract) {
    return {
        ...draft,
        contract,
        transmittal_number: resolveTransmittalNumberForContract(draft, contract),
    };
}
/** Next transmittal number for this contract, with a clear enclosure list. Recipient and cover setup stay. */
export function startNewTransmittal(current) {
    const bumped = bumpTransmittalNumberForContract(current, nextTransmittalNumber(current.transmittal_number));
    return {
        ...bumped,
        date: new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
        enclosures: [emptyEnclosure()],
        include_paint_sheet: false,
        include_wc_sheet: false,
        include_frp_sheet: false,
        paint_submittal_nums: [],
        wc_submittal_nums: [],
        frp_submittal_nums: [],
        combine_enclosures: false,
    };
}
export function bumpTransmittalNumberForContract(draft, nextNumber) {
    const merged = mergeActiveTransmittalNumber(draft);
    const num = normalizeTransmittalNumber(nextNumber);
    return {
        ...merged,
        transmittal_number: num,
        transmittal_numbers: {
            ...merged.transmittal_numbers,
            [merged.contract]: num,
        },
    };
}
