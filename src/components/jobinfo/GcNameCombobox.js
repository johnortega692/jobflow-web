import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Saved GC source and fill behavior, inspected before this control was added:
 *
 * Source: JobInfoSetupDrawer loads `loadContactDirectory(userId)` while the
 * drawer is open. That reads merged org/user settings (`loadRawUserSettings`
 * in contactDirectory.ts) and keeps `general_contractors` in `gcDirectory`.
 * Each saved GC is a `GcEntry`: `{ name, address, office_phone }` only
 * (types/contactDirectory.ts). Blank names are dropped by normalize/dedupe.
 *
 * Choosing a name calls the existing `applyGcFromDirectory` handler.
 * `lookupGeneralContractor` matches the name case-insensitively. On a hit it
 * sets `project.contractor` to `hit.name`, `jobInfo.gc_address` to
 * `hit.address`, and `jobInfo.gc_office_phone` to `hit.office_phone` only
 * when that phone is non-empty. It does not change fax, GC job #, or people
 * fields. A miss only sets `contractor`.
 *
 * No function adds one GC from the current company fields. `saveContactDirectory`
 * writes the whole directory. `mergeGeneralContractors` only merges an imported
 * list on the settings screen. That screen appends `emptyGcEntry()` into local
 * state. The "+ Save as a saved GC" row is omitted.
 *
 * `GcEntry` has no last-used or updated timestamp, so an empty query is A–Z
 * only (no Recent group). `projects.contractor` and `projects.updated_at`
 * exist, but that is not a timestamp on the saved GC and is not queried here.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, } from "react";
import { createPortal } from "react-dom";
import { gcCompanyName } from "../../lib/gcCompanyName";
function streetSegment(address) {
    const line = (address ?? "").split(/\r?\n/, 1)[0] ?? "";
    return line.split(",")[0]?.trim() ?? "";
}
function optionMeta(entry) {
    const phone = entry.office_phone?.trim() ?? "";
    const street = streetSegment(entry.address ?? "");
    return [phone, street].filter(Boolean).join(" · ");
}
function highlightName(name, query) {
    const q = query.trim();
    if (!q)
        return name;
    const at = name.toLowerCase().indexOf(q.toLowerCase());
    if (at < 0)
        return name;
    return (_jsxs(_Fragment, { children: [name.slice(0, at), _jsx("span", { className: "job-info-gc-match", children: name.slice(at, at + q.length) }), name.slice(at + q.length)] }));
}
export function SavedNameCombobox({ id, value, entries, className, flash = false, filledNotice, listLabel, emptyText, toggleLabel, filledText, aliasName, onValueChange, onPick, onUndo, onSaveNew, saveLabel, savingNew = false, }) {
    const listId = useId();
    const noticeId = useId();
    const rootRef = useRef(null);
    const inputRef = useRef(null);
    const listRef = useRef(null);
    const skipFocusOpen = useRef(false);
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const [box, setBox] = useState(null);
    const saved = useMemo(() => entries.filter((entry) => entry.name.trim()).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" })), [entries]);
    const query = value.trim().toLowerCase();
    const options = useMemo(() => (query ? saved.filter((entry) => entry.name.toLowerCase().includes(query)) : saved), [saved, query]);
    const exact = saved.some((entry) => {
        if (!query)
            return false;
        const full = entry.name.trim().toLowerCase();
        return full === query || (aliasName ? aliasName(entry.name).toLowerCase() === query : false);
    });
    useEffect(() => {
        setActiveIndex(options.length === 0 ? -1 : 0);
    }, [options]);
    useLayoutEffect(() => {
        if (!open)
            return;
        const input = inputRef.current;
        if (!input)
            return;
        const place = () => {
            const rect = input.getBoundingClientRect();
            const panel = input.closest(".job-info-drawer-panel")?.getBoundingClientRect();
            const panelTop = panel?.top ?? 0;
            const panelBottom = panel?.bottom ?? window.innerHeight;
            const spaceBelow = panelBottom - rect.bottom - 6;
            const spaceAbove = rect.top - panelTop - 6;
            const below = spaceBelow >= 120 || spaceBelow >= spaceAbove;
            const maxHeight = Math.min(280, Math.max(48, below ? spaceBelow : spaceAbove));
            const top = below ? rect.bottom + 2 : Math.max(panelTop + 4, rect.top - 2 - maxHeight);
            setBox({ top, left: rect.left, width: rect.width, maxHeight });
        };
        place();
        const scroller = input.closest(".job-info-drawer-body");
        scroller?.addEventListener("scroll", place, { passive: true });
        window.addEventListener("resize", place);
        return () => {
            scroller?.removeEventListener("scroll", place);
            window.removeEventListener("resize", place);
        };
    }, [open, value, exact, options.length]);
    useEffect(() => {
        if (!open)
            return;
        const onPointerDown = (event) => {
            const target = event.target;
            if (!target)
                return;
            if (rootRef.current?.contains(target) || listRef.current?.contains(target))
                return;
            setOpen(false);
        };
        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [open]);
    useEffect(() => {
        if (!open || activeIndex < 0)
            return;
        listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
    }, [open, activeIndex, box]);
    function openAtMatch() {
        const exactIndex = options.findIndex((entry) => entry.name.trim().toLowerCase() === query);
        setActiveIndex(exactIndex >= 0 ? exactIndex : options.length > 0 ? 0 : -1);
        setOpen(true);
    }
    function choose(entry) {
        onPick(entry.name);
        setOpen(false);
    }
    function onKeyDown(event) {
        if (event.key === "ArrowDown") {
            event.preventDefault();
            if (!open) {
                openAtMatch();
                return;
            }
            setActiveIndex((index) => (options.length === 0 ? -1 : Math.min(index < 0 ? 0 : index + 1, options.length - 1)));
            return;
        }
        if (event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) {
                openAtMatch();
                return;
            }
            setActiveIndex((index) => (options.length === 0 ? -1 : Math.max((index < 0 ? 0 : index) - 1, 0)));
            return;
        }
        if (event.key === "Escape") {
            if (!open)
                return;
            event.preventDefault();
            setOpen(false);
            return;
        }
        if (event.key === "Enter" && open) {
            event.preventDefault();
            const entry = options[activeIndex];
            if (entry)
                choose(entry);
        }
    }
    const list = open && box
        ? createPortal(_jsxs("div", { ref: listRef, id: listId, role: "listbox", "aria-label": listLabel, className: "job-info-gc-list", style: { top: box.top, left: box.left, width: box.width, maxHeight: box.maxHeight }, children: [options.length === 0 ? (_jsx("p", { className: "job-info-gc-empty", children: emptyText })) : (options.map((entry, index) => {
                    const meta = entry.meta;
                    return (_jsxs("div", { id: `${listId}-opt-${index}`, role: "option", "aria-selected": index === activeIndex, "data-index": index, className: `job-info-gc-option${index === activeIndex ? " is-active" : ""}`, onMouseEnter: () => setActiveIndex(index), onMouseDown: (event) => event.preventDefault(), onClick: () => choose(entry), children: [_jsx("span", { className: "job-info-gc-option-name", children: highlightName(entry.name, value) }), meta ? _jsx("span", { className: "job-info-gc-option-meta", children: meta }) : null] }, `${entry.name}-${index}`));
                })), onSaveNew && value.trim() && !exact ? (_jsx("button", { type: "button", className: "job-info-gc-option job-info-gc-save", disabled: savingNew, onMouseDown: (event) => event.preventDefault(), onClick: () => {
                        onSaveNew();
                        setOpen(false);
                    }, children: savingNew ? "Saving…" : saveLabel || "Save as new" })) : null] }), document.body)
        : null;
    return (_jsxs(_Fragment, { children: [_jsxs("div", { ref: rootRef, className: `job-info-gc-combo${exact ? " has-saved" : ""}`, children: [_jsx("input", { ref: inputRef, id: id, role: "combobox", className: [className, flash ? "job-info-gc-flash" : ""].filter(Boolean).join(" ") || undefined, value: value, "aria-expanded": open, "aria-controls": listId, "aria-autocomplete": "list", "aria-activedescendant": open && activeIndex >= 0 ? `${listId}-opt-${activeIndex}` : undefined, "aria-describedby": filledNotice ? noticeId : undefined, autoComplete: "off", onFocus: () => {
                            if (skipFocusOpen.current) {
                                skipFocusOpen.current = false;
                                return;
                            }
                            openAtMatch();
                        }, onChange: (event) => {
                            onValueChange(event.target.value);
                            setOpen(true);
                        }, onKeyDown: onKeyDown }), exact ? (_jsx("span", { className: "job-info-gc-saved", "aria-hidden": "true", children: "Saved" })) : null, _jsx("button", { type: "button", className: "job-info-gc-toggle", tabIndex: -1, "aria-label": toggleLabel, onMouseDown: (event) => {
                            event.preventDefault();
                            const input = inputRef.current;
                            if (open) {
                                if (input && document.activeElement !== input)
                                    skipFocusOpen.current = true;
                                setOpen(false);
                            }
                            else {
                                openAtMatch();
                            }
                            input?.focus();
                        }, children: "\u25BE" })] }), filledNotice ? (_jsxs("p", { id: noticeId, className: "job-info-gc-filled", "aria-live": "polite", children: [_jsx("span", { children: filledText }), _jsx("button", { type: "button", className: "job-info-text-link", onClick: onUndo, children: "Undo" })] })) : null, list] }));
}
export function GcNameCombobox({ directory, ...props }) {
    const entries = useMemo(() => directory
        .filter((entry) => entry.name.trim())
        .map((entry) => ({ name: entry.name, meta: optionMeta(entry) })), [directory]);
    return (_jsx(SavedNameCombobox, { ...props, entries: entries, listLabel: "Saved GCs", emptyText: "No saved GC matches.", toggleLabel: "Show saved GCs", filledText: "Filled company fields from saved GC.", aliasName: gcCompanyName }));
}
