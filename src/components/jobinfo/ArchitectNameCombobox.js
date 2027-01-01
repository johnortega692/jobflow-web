import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo } from "react";
import { SavedNameCombobox } from "./GcNameCombobox";
function streetSegment(address) {
    const line = address.split(/\r?\n/, 1)[0] ?? "";
    return line.split(",")[0]?.trim() ?? "";
}
export function ArchitectNameCombobox({ directory, saving = false, saveError, onSave, value, ...props }) {
    const entries = useMemo(() => directory
        .filter((entry) => entry.company.trim())
        .map((entry) => ({ name: entry.company, meta: streetSegment(entry.address) })), [directory]);
    const company = value.trim();
    const alreadySaved = entries.some((entry) => entry.name.trim().toLowerCase() === company.toLowerCase());
    const canSave = Boolean(company) && !alreadySaved;
    return (_jsxs(_Fragment, { children: [_jsx(SavedNameCombobox, { ...props, value: value, entries: entries, listLabel: "Saved architects", emptyText: "No saved architect matches.", toggleLabel: "Show saved architects", filledText: "Filled address from saved architect.", onSaveNew: canSave ? onSave : undefined, savingNew: saving, saveLabel: `Save “${company}”` }), canSave ? (_jsx("button", { type: "button", className: "job-info-text-link", onClick: onSave, disabled: saving, children: saving ? "Saving…" : `Save “${company}”` })) : null, saveError ? _jsx("p", { className: "job-info-gc-filled", children: saveError }) : null] }));
}
