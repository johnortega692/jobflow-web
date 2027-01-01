import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { FlagSwitch } from "../jobinfo/StageStepper";
import { DateInput } from "../DateInput";
import { toIsoDateValue } from "../../lib/dateInputUtils";
import { formatMoney0 } from "../../lib/manpowerCalculator";
import { weekColumnLabel, weekDayIsos } from "../../lib/manpowerCalendar";
import { blankRentalLine, callOffByIso, orderByIso, rentalIsConfirmed, rentalQuoteForLine, rentalReminders, rentalUnitWeeks, rentalWeekFill, RENTAL_STATUSES, RENTAL_STATUS_LABEL, } from "../../lib/rentalEquipment";
function todayIso() {
    const date = new Date();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
}
function shortDate(iso) {
    const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match)
        return iso;
    return `${Number(match[2])}/${Number(match[3])}`;
}
function rangeLabel(onRentIso, offRentIso) {
    if (onRentIso && offRentIso)
        return `${shortDate(onRentIso)} to ${shortDate(offRentIso)}`;
    if (onRentIso)
        return `From ${shortDate(onRentIso)}`;
    if (offRentIso)
        return `Thru ${shortDate(offRentIso)}`;
    return "Set dates";
}
function menuColumns(weekCount) {
    return {
        gridTemplateColumns: `minmax(9.25rem, 1.3fr) repeat(${Math.max(weekCount, 1)}, minmax(3.35rem, 1fr)) 3.5rem 4.7rem 5.6rem`,
    };
}
function parseRate(raw) {
    const value = Number(raw.replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(value) || value <= 0)
        return null;
    return Math.round(value * 100) / 100;
}
function weekOverridesFor(cells, equipmentId) {
    const map = new Map();
    for (const cell of cells) {
        if (cell.equipmentId === equipmentId && !cell.dayIso)
            map.set(cell.weekStartIso, cell.quantity);
    }
    return map;
}
export function RentalShiftDialog({ dayDelta, lines, checked, onToggle, onCancel, onApply }) {
    const weeks = Math.max(1, Math.round(Math.abs(dayDelta) / 7));
    const direction = dayDelta > 0 ? "later" : "earlier";
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onCancel, children: _jsxs("div", { className: "modal card stack billing-rental-shift", role: "dialog", "aria-modal": "true", "aria-labelledby": "rental-shift-title", onClick: (event) => event.stopPropagation(), children: [_jsx("h2", { id: "rental-shift-title", children: "Shift rental equipment?" }), _jsxs("p", { className: "muted small", children: ["Labor moved ", weeks, " week", weeks === 1 ? "" : "s", " ", direction, ". Shift the checked rentals by the same amount. Confirmed orders stay on their dates unless you check them."] }), _jsx("ul", { className: "billing-rental-shift-list", children: lines.map((line) => (_jsx("li", { children: _jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: checked.has(line.id), onChange: () => onToggle(line.id) }), _jsxs("span", { children: [line.name.trim() || "Untitled equipment", " · ", RENTAL_STATUS_LABEL[line.status], rentalIsConfirmed(line.status) ? " · confirmed" : ""] })] }) }, line.id))) }), _jsxs("div", { className: "row-between", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: onCancel, children: "Don't shift" }), _jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: checked.size === 0, onClick: onApply, children: "Shift checked" })] })] }) }));
}
export function RentalEquipmentSection({ billing, weeks, canEdit, saving, onSave }) {
    const focusId = useRef(null);
    const billingRef = useRef(billing);
    useEffect(() => {
        billingRef.current = billing;
    }, [billing]);
    const [draft, setDraft] = useState({});
    const [editingWeek, setEditingWeek] = useState(null);
    const [openId, setOpenId] = useState(null);
    const equipment = billing.rentalEquipment ?? [];
    const cells = billing.rentalEquipmentCells ?? [];
    const reminders = rentalReminders(equipment, todayIso());
    const holidays = billing.holidays ?? [];
    const estimated = equipment.reduce((sum, line) => sum + (rentalQuoteForLine(line, holidays)?.total ?? 0), 0);
    function save(next) {
        if (!canEdit)
            return;
        billingRef.current = next;
        onSave(next);
    }
    function patchLine(id, patch) {
        const current = billingRef.current;
        save({
            ...current,
            rentalEquipment: current.rentalEquipment.map((line) => (line.id === id ? { ...line, ...patch } : line)),
        });
    }
    function addEquipment() {
        const id = crypto.randomUUID();
        focusId.current = id;
        setOpenId(id);
        const current = billingRef.current;
        save({ ...current, rentalEquipment: [...current.rentalEquipment, blankRentalLine(id)] });
    }
    function duplicateEquipment(id) {
        const current = billingRef.current;
        const source = current.rentalEquipment.find((line) => line.id === id);
        if (!source)
            return;
        const copyId = crypto.randomUUID();
        const copy = { ...source, id: copyId, quantity: 1 };
        const index = current.rentalEquipment.findIndex((line) => line.id === id);
        const rentalEquipment = [...current.rentalEquipment];
        rentalEquipment.splice(index + 1, 0, copy);
        focusId.current = copyId;
        setOpenId(copyId);
        save({ ...current, rentalEquipment });
    }
    function removeEquipment(id) {
        if (openId === id)
            setOpenId(null);
        const current = billingRef.current;
        save({
            ...current,
            rentalEquipment: current.rentalEquipment.filter((line) => line.id !== id),
            rentalEquipmentCells: current.rentalEquipmentCells.filter((cell) => cell.equipmentId !== id),
        });
    }
    function setWeekOverride(id, week, quantity) {
        const current = billingRef.current;
        const rest = current.rentalEquipmentCells.filter((cell) => !(cell.equipmentId === id && cell.weekStartIso === week && !cell.dayIso));
        save({
            ...current,
            rentalEquipmentCells: quantity == null ? rest : [...rest, { equipmentId: id, weekStartIso: week, quantity }],
        });
    }
    function draftValue(key, stored) {
        if (key in draft)
            return draft[key] ?? "";
        return stored == null ? "" : String(stored);
    }
    function remember(key, value) {
        setDraft((current) => ({ ...current, [key]: value }));
    }
    function forget(key) {
        setDraft((current) => {
            const next = { ...current };
            delete next[key];
            return next;
        });
    }
    return (_jsxs("section", { className: "billing-rental", "aria-labelledby": "rental-equipment-title", children: [_jsxs("div", { className: "billing-rental-head", children: [_jsxs("div", { children: [_jsx("h3", { id: "rental-equipment-title", children: "Rental equipment" }), _jsx("p", { className: "muted small", children: "Select a row to edit its details." })] }), _jsxs("div", { className: "billing-rental-head-actions", children: [equipment.length > 0 ? (_jsxs("span", { className: "billing-rental-rent", children: ["Est. ", formatMoney0(estimated), equipment.some((line) => !rentalQuoteForLine(line, holidays))
                                        ? ` (${equipment.filter((line) => !rentalQuoteForLine(line, holidays)).length} unpriced)`
                                        : ""] })) : null, canEdit ? (_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: saving, onClick: addEquipment, children: "+ Add equipment" })) : null] })] }), reminders.length > 0 ? (_jsx("ul", { className: "billing-rental-reminders", children: reminders.map((reminder) => (_jsx("li", { className: reminder.overdue ? "is-due" : "", children: reminder.text }, `${reminder.kind}-${reminder.equipmentId}`))) })) : null, equipment.length === 0 ? (_jsx("p", { className: "muted small", children: "No rental equipment yet." })) : (_jsxs("div", { className: "billing-rental-menu", tabIndex: 0, "aria-label": "Rental equipment", children: [_jsxs("div", { className: "billing-rental-cols billing-rental-cols-head", style: menuColumns(weeks.length), children: [_jsx("span", { children: "Equipment" }), weeks.map((week) => {
                                const holiday = weekDayIsos(week).some((iso) => holidays.includes(iso));
                                return (_jsxs("span", { className: `num billing-rental-week-label${holiday ? " is-holiday" : ""}`, title: holiday ? "Includes a holiday" : undefined, children: [weekColumnLabel(week), holiday ? _jsx("span", { className: "billing-week-holiday-mark", children: "Hol" }) : null] }, week));
                            }), _jsx("span", { className: "num", children: "Unit-wks" }), _jsx("span", { className: "num", children: "Est." }), _jsx("span", { children: "Status" })] }), equipment.map((line) => {
                        const overrides = weekOverridesFor(cells, line.id);
                        const unitWeeks = rentalUnitWeeks(line, weeks, overrides, holidays);
                        const quote = rentalQuoteForLine(line, holidays);
                        const orderBy = orderByIso(line.onRentIso);
                        const callOffBy = callOffByIso(line.offRentIso);
                        const datesInverted = Boolean(line.onRentIso && line.offRentIso && line.offRentIso < line.onRentIso);
                        const open = openId === line.id;
                        const missingRate = Boolean(line.onRentIso && line.offRentIso && !quote);
                        const name = line.name.trim() || "Equipment";
                        return (_jsxs("article", { className: `billing-rental-card${open ? " is-open" : ""}`, children: [_jsxs("div", { className: "billing-rental-summary", style: menuColumns(weeks.length), onClick: () => setOpenId(open ? null : line.id), children: [_jsxs("button", { type: "button", className: "billing-rental-toggle", "aria-expanded": open, onClick: (event) => {
                                                event.stopPropagation();
                                                setOpenId(open ? null : line.id);
                                            }, children: [_jsx("span", { className: "billing-rental-chevron", "aria-hidden": true }), _jsxs("span", { children: [_jsx("strong", { children: name }), _jsxs("small", { children: [rangeLabel(line.onRentIso, line.offRentIso), line.skipClosedDays ? " · Weekdays" : ""] })] })] }), weeks.map((week) => {
                                            const override = overrides.has(week) ? overrides.get(week) : null;
                                            const fill = rentalWeekFill(line, week, override, holidays);
                                            const key = `${line.id}:${week}`;
                                            const editing = editingWeek === key;
                                            return (_jsx("div", { className: "billing-rental-week-cell", onClick: (event) => event.stopPropagation(), children: editing ? (_jsx("input", { className: "billing-rental-qty", autoFocus: true, "aria-label": `${name} week ${weekColumnLabel(week)}`, defaultValue: fill && fill.quantity > 0 ? "1" : "", onBlur: (event) => {
                                                        const text = event.target.value.trim().toLowerCase();
                                                        const autoOn = (rentalWeekFill(line, week, null, holidays)?.quantity ?? 0) > 0;
                                                        const markedOff = text === "0" || text === "-" || text === "—";
                                                        const next = markedOff ? (autoOn ? 0 : null) : text === "" || autoOn ? null : 1;
                                                        setWeekOverride(line.id, week, next);
                                                        setEditingWeek(null);
                                                    } })) : (_jsx("button", { type: "button", className: `billing-rental-chip${fill?.overridden ? " is-override" : ""}${fill && fill.quantity > 0 ? "" : " is-empty"}`, disabled: !canEdit || saving, title: fill?.overridden
                                                        ? "Edited for this week. Leave it blank to use the dates."
                                                        : "On rent this week. Type 0 to clear it.", onClick: () => setEditingWeek(key), children: fill && fill.quantity > 0 ? (_jsxs(_Fragment, { children: [_jsx("strong", { children: "1" }), fill.note ? _jsx("small", { children: fill.note }) : null] })) : (_jsx("span", { children: "\u2014" })) })) }, week));
                                        }), _jsx("span", { className: "billing-rental-stat num", children: unitWeeks > 0 ? unitWeeks : "—" }), _jsx("span", { className: "billing-rental-stat num", title: quote?.summary, children: quote ? formatMoney0(quote.total) : "—" }), _jsxs("span", { className: "billing-rental-status", children: [_jsx("span", { children: RENTAL_STATUS_LABEL[line.status] }), missingRate ? _jsx("small", { children: "Missing rate" }) : null] })] }), open ? (_jsxs("div", { className: "billing-rental-form", children: [_jsxs("div", { className: "billing-rental-form-row billing-rental-form-row--main", children: [_jsxs("label", { children: ["Equipment", _jsx("input", { id: `rental-name-${line.id}`, ref: (node) => {
                                                                if (node && focusId.current === line.id) {
                                                                    node.focus();
                                                                    focusId.current = null;
                                                                }
                                                            }, value: draftValue(`${line.id}:name`, line.name), maxLength: 80, placeholder: "Boom, 45 ft", "aria-label": "Equipment and size", disabled: !canEdit || saving, onChange: (event) => remember(`${line.id}:name`, event.target.value), onBlur: (event) => {
                                                                patchLine(line.id, { name: event.target.value });
                                                                forget(`${line.id}:name`);
                                                            } })] }), _jsxs("label", { children: ["Qty", _jsx("input", { value: "1", readOnly: true, "aria-label": `${name} quantity`, title: "Each row is one piece. Duplicate the row for another." })] }), _jsxs("label", { children: ["On rent", _jsx(DateInput, { value: line.onRentIso, disabled: !canEdit || saving, onChange: (value) => patchLine(line.id, { onRentIso: toIsoDateValue(value) }) })] }), _jsxs("label", { children: ["Off rent", _jsx(DateInput, { value: line.offRentIso, disabled: !canEdit || saving, onChange: (value) => patchLine(line.id, { offRentIso: toIsoDateValue(value) }) })] }), _jsxs("label", { children: ["Status", _jsx("select", { "aria-label": `${name} status`, value: line.status, disabled: !canEdit || saving, onChange: (event) => patchLine(line.id, { status: event.target.value }), children: RENTAL_STATUSES.map((status) => (_jsx("option", { value: status, children: RENTAL_STATUS_LABEL[status] }, status))) })] })] }), datesInverted ? _jsx("p", { className: "billing-rental-warn", children: "Off-rent is before on-rent." }) : null, _jsxs("div", { className: "billing-rental-form-row billing-rental-form-row--pair", children: [_jsxs("label", { children: ["Vendor", _jsx("input", { value: draftValue(`${line.id}:vendor`, line.vendor), placeholder: "Optional", "aria-label": `${name} vendor`, disabled: !canEdit || saving, onChange: (event) => remember(`${line.id}:vendor`, event.target.value), onBlur: (event) => {
                                                                patchLine(line.id, { vendor: event.target.value });
                                                                forget(`${line.id}:vendor`);
                                                            } })] }), _jsxs("label", { children: ["PO #", _jsx("input", { value: draftValue(`${line.id}:po`, line.poNumber), placeholder: "Optional", "aria-label": `${name} PO number`, disabled: !canEdit || saving, onChange: (event) => remember(`${line.id}:po`, event.target.value), onBlur: (event) => {
                                                                patchLine(line.id, { poNumber: event.target.value });
                                                                forget(`${line.id}:po`);
                                                            } })] })] }), _jsx("div", { className: "billing-rental-form-row billing-rental-form-row--rates", children: [
                                                ["dayRate", "Day rate"],
                                                ["weekRate", "Week rate"],
                                                ["fourWeekRate", "4-week rate"],
                                                ["deliveryPickup", "Delivery"],
                                            ].map(([field, label]) => (_jsxs("label", { children: [label, _jsx("input", { inputMode: "decimal", "aria-label": `${name} ${label}`, value: draftValue(`${line.id}:${field}`, line[field]), disabled: !canEdit || saving, onChange: (event) => remember(`${line.id}:${field}`, event.target.value), onBlur: (event) => {
                                                            patchLine(line.id, { [field]: parseRate(event.target.value) });
                                                            forget(`${line.id}:${field}`);
                                                        } })] }, field))) }), _jsxs("div", { className: "billing-rental-form-foot", children: [_jsxs("span", { className: "billing-rental-deadlines", children: [_jsx(FlagSwitch, { label: "Skip weekends and holidays", tone: "accent", checked: line.skipClosedDays, disabled: !canEdit || saving, onChange: (on) => patchLine(line.id, { skipClosedDays: on }) }), orderBy ? _jsxs("span", { children: ["Order by ", shortDate(orderBy)] }) : null, callOffBy ? _jsxs("span", { children: ["Call off by ", shortDate(callOffBy)] }) : null] }), canEdit ? (_jsxs("span", { className: "billing-rental-line-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", disabled: saving, onClick: () => duplicateEquipment(line.id), children: "Duplicate" }), _jsx("button", { type: "button", className: "btn btn-sm billing-rental-remove", disabled: saving, onClick: () => removeEquipment(line.id), children: "Remove" })] })) : null] })] })) : null] }, line.id));
                    })] }))] }));
}
