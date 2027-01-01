import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from "react";
import { calendarDaysBetween, localIsoDate, snoozeProjectNote, toggleProjectNoteDone, } from "../../lib/projectNotes";
import { waitForNoteDoneHold } from "../notes/useNoteDoneHold";
import "./ProjectsFollowUpsCard.css";
export function compareRows(a, b) {
    const aDate = a.followUpDate ?? "9999-12-31";
    const bDate = b.followUpDate ?? "9999-12-31";
    if (aDate !== bDate)
        return aDate.localeCompare(bDate);
    const byJob = a.jobNumber.localeCompare(b.jobNumber, undefined, { numeric: true, sensitivity: "base" });
    if (byJob !== 0)
        return byJob;
    return a.body.localeCompare(b.body, undefined, { sensitivity: "base" });
}
export function jobLabel(row) {
    const name = row.jobName.trim() || "Untitled job";
    const number = row.jobNumber.trim();
    return number ? `${number} · ${name}` : name;
}
export function noteLabel(body) {
    const trimmed = body.trim().replace(/\s+/g, " ");
    return trimmed.length > 80 ? `${trimmed.slice(0, 77)}…` : trimmed;
}
export function datePill(iso, today) {
    if (!iso)
        return null;
    if (iso < today) {
        const late = calendarDaysBetween(iso, today);
        return { text: `${late}d late`, tone: "overdue" };
    }
    if (iso === today)
        return { text: "Today", tone: "today" };
    const [year, month, day] = iso.split("-").map(Number);
    const date = new Date(year, (month ?? 1) - 1, day);
    const sameYear = year === Number(today.slice(0, 4));
    return {
        text: date.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: sameYear ? undefined : "numeric",
        }),
        tone: "future",
    };
}
function errorMessage(err) {
    return err instanceof Error ? err.message : "Could not update the follow-up.";
}
export function followUpsColumnPill(rows) {
    if (!rows?.length)
        return null;
    const today = localIsoDate();
    let due = 0;
    let flags = 0;
    let overdue = false;
    for (const row of rows) {
        if (row.type === "flag")
            flags += 1;
        else
            due += 1;
        if (row.followUpDate && row.followUpDate < today)
            overdue = true;
    }
    const parts = [];
    if (due)
        parts.push(`${due} due`);
    if (flags)
        parts.push(`${flags} flag${flags === 1 ? "" : "s"}`);
    if (!parts.length)
        return null;
    return { text: parts.join(" · "), overdue };
}
export function FollowUpsColumnPill({ rows }) {
    const pill = followUpsColumnPill(rows);
    if (!pill)
        return null;
    return (_jsx("span", { className: pill.overdue ? "projects-followups-pill projects-followups-pill--overdue" : "projects-followups-pill", children: pill.text }));
}
/** Complete and snooze handlers for the Projects follow-ups list. */
export function useFollowUpActions(onChange) {
    const [error, setError] = useState(null);
    const [busyIds, setBusyIds] = useState(() => new Set());
    const busyRef = useRef(new Set());
    function markBusy(id, busy) {
        if (busy)
            busyRef.current.add(id);
        else
            busyRef.current.delete(id);
        setBusyIds((prev) => {
            const next = new Set(prev);
            if (busy)
                next.add(id);
            else
                next.delete(id);
            return next;
        });
    }
    async function onToggle(row) {
        if (busyRef.current.has(row.id))
            return;
        markBusy(row.id, true);
        setError(null);
        try {
            await toggleProjectNoteDone(row.id, "open");
            await waitForNoteDoneHold();
            onChange((current) => current.filter((item) => item.id !== row.id));
        }
        catch (err) {
            setError(errorMessage(err));
        }
        finally {
            markBusy(row.id, false);
        }
    }
    async function onSnooze(row, amount) {
        if (busyRef.current.has(row.id))
            return;
        markBusy(row.id, true);
        setError(null);
        try {
            const next = await snoozeProjectNote(row.id, amount);
            onChange((current) => current.map((item) => (item.id === row.id ? { ...item, followUpDate: next.follow_up_date } : item)));
        }
        catch (err) {
            setError(errorMessage(err));
        }
        finally {
            markBusy(row.id, false);
        }
    }
    return { error, busyIds, onToggle, onSnooze };
}
export function SnoozeControl({ label, disabled, onSnooze, }) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const menuRef = useRef(null);
    const menuId = useId();
    useEffect(() => {
        if (!open)
            return;
        menuRef.current?.querySelector("button")?.focus();
        function onPointer(event) {
            const target = event.target;
            if (!(target instanceof Node) || rootRef.current?.contains(target))
                return;
            setOpen(false);
        }
        function onKey(event) {
            if (event.key === "Escape")
                setOpen(false);
        }
        document.addEventListener("mousedown", onPointer);
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("mousedown", onPointer);
            document.removeEventListener("keydown", onKey);
        };
    }, [open]);
    return (_jsxs("div", { className: "projects-followups-snooze", ref: rootRef, onClick: (event) => event.stopPropagation(), children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-icon btn-small projects-followups-snooze-btn", "aria-label": `Snooze “${label}”`, title: "Snooze", "aria-haspopup": "menu", "aria-expanded": open, "aria-controls": open ? menuId : undefined, disabled: disabled, onClick: () => setOpen((current) => !current), children: _jsxs("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: [_jsx("path", { d: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" }), _jsx("path", { d: "M13.73 21a2 2 0 0 1-3.46 0" })] }) }), open ? (_jsxs("div", { ref: menuRef, id: menuId, className: "projects-followups-snooze-menu", role: "menu", "aria-label": `Snooze “${label}”`, children: [_jsx("button", { type: "button", className: "btn btn-small btn-ghost", role: "menuitem", onClick: () => {
                            setOpen(false);
                            onSnooze("day");
                        }, children: "+1 day" }), _jsx("button", { type: "button", className: "btn btn-small btn-ghost", role: "menuitem", onClick: () => {
                            setOpen(false);
                            onSnooze("week");
                        }, children: "+1 week" })] })) : null] }));
}
