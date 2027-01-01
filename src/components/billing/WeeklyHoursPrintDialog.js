import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { FlagSwitch } from "../jobinfo/StageStepper";
import { PEOPLE_PRINT_KEY } from "../../lib/weeklyHoursPrint";
export function WeeklyHoursPrintDialog({ busy, error, onClose, onPrint }) {
    const [measure, setMeasure] = useState("hours");
    const [layout, setLayout] = useState("week");
    const [hideEquipmentPricing, setHideEquipmentPricing] = useState(false);
    useEffect(() => {
        function onKey(event) {
            if (event.key === "Escape" && !busy)
                onClose();
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [busy, onClose]);
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: () => { if (!busy)
            onClose(); }, children: _jsxs("div", { className: "modal card stack weekly-print-dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "weekly-print-title", onClick: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "row-between wrap gap", children: [_jsx("h2", { id: "weekly-print-title", className: "billing-card-title", children: "Print weekly hours" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: onClose, disabled: busy, children: "Close" })] }), _jsxs("div", { className: "weekly-print-field", children: [_jsx("span", { id: "weekly-print-measure", children: "Show" }), _jsxs("div", { className: "transmittal-segment", role: "group", "aria-labelledby": "weekly-print-measure", children: [_jsx("button", { type: "button", className: measure === "hours" ? "is-on" : "", "aria-pressed": measure === "hours", onClick: () => setMeasure("hours"), children: "Hours" }), _jsx("button", { type: "button", className: measure === "people" ? "is-on" : "", "aria-pressed": measure === "people", onClick: () => setMeasure("people"), children: "People" })] }), _jsx("p", { className: "muted small", children: measure === "people" ? PEOPLE_PRINT_KEY : "Hours prints the planned hours as they are." })] }), _jsxs("div", { className: "weekly-print-field", children: [_jsx("span", { id: "weekly-print-layout", children: "Layout" }), _jsxs("div", { className: "transmittal-segment", role: "group", "aria-labelledby": "weekly-print-layout", children: [_jsx("button", { type: "button", className: layout === "week" ? "is-on" : "", "aria-pressed": layout === "week", onClick: () => setLayout("week"), children: "Week totals" }), _jsx("button", { type: "button", className: layout === "days" ? "is-on" : "", "aria-pressed": layout === "days", onClick: () => setLayout("days"), children: "Monday through Sunday" })] }), _jsx("p", { className: "muted small", children: "Week totals print one number for each week. Monday through Sunday opens every week into a calendar, the way a scheduler prints a timescale." })] }), _jsx(FlagSwitch, { label: "Hide equipment pricing", tone: "accent", checked: hideEquipmentPricing, disabled: busy, onChange: setHideEquipmentPricing }), _jsx("p", { className: "muted small", children: "Turn this on to leave equipment rates and estimates off the PDF." }), error ? _jsx("p", { className: "banner banner-error", children: error }) : null, _jsxs("div", { className: "row-between", children: [_jsx("span", {}), _jsx("button", { type: "button", className: "btn btn-primary btn-sm", disabled: busy, onClick: () => onPrint(measure, layout, hideEquipmentPricing), children: busy ? "Preparing…" : "Save PDF" })] })] }) }));
}
