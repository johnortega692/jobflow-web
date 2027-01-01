import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { cloneElement, isValidElement, useId } from "react";
function EyeIcon({ off }) {
    if (off) {
        return (_jsxs("svg", { width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": true, children: [_jsx("path", { d: "M3 3l18 18" }), _jsx("path", { d: "M10.6 10.6a2 2 0 0 0 2.8 2.8" }), _jsx("path", { d: "M9.9 5.1A10.8 10.8 0 0 1 12 5c5 0 9.3 3.1 11 7-1 2.2-2.6 4.1-4.6 5.4" }), _jsx("path", { d: "M6.1 6.1C4.2 7.4 2.7 9.2 1.8 11.2 3.5 16 7.8 19 12.8 19c1.1 0 2.2-.2 3.2-.5" })] }));
    }
    return (_jsxs("svg", { width: "13", height: "13", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": true, children: [_jsx("path", { d: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" }), _jsx("circle", { cx: "12", cy: "12", r: "3" })] }));
}
export function PdfVisibilityPill({ showInPdf, onChange, label, disabled }) {
    return (_jsxs("button", { type: "button", className: `plh-pdf${showInPdf ? " is-on" : ""}`, disabled: disabled, "aria-pressed": showInPdf, "aria-label": showInPdf ? `Hide ${label} in PDF` : `Show ${label} in PDF`, onClick: () => onChange(!showInPdf), children: [_jsx(EyeIcon, { off: !showInPdf }), showInPdf ? "In PDF" : "Hidden"] }));
}
/** Settings input with an In PDF / Hidden pill inside the field. */
export function PdfFieldRow({ label, showInPdf, onShowInPdfChange, children, className, hint, disabled, }) {
    const fieldId = useId();
    const control = isValidElement(children)
        ? cloneElement(children, { id: fieldId })
        : children;
    return (_jsxs("div", { className: `plh-field${className ? ` ${className}` : ""}`, children: [_jsx("label", { className: "plh-field-label", htmlFor: fieldId, children: label }), _jsxs("div", { className: "plh-control", children: [control, _jsx(PdfVisibilityPill, { showInPdf: showInPdf, onChange: onShowInPdfChange, label: label, disabled: disabled })] }), hint ? _jsx("p", { className: "plh-hint", children: hint }) : null] }));
}
