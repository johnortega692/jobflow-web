import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { buildEmailRelayPlainBody, copyEmailRelayHtml, defaultEmailRelayDetails, openEmailRelayMailto, } from "../../lib/transmittalHelpers";
import { resolveEmailSignatureLogoUrl } from "../../lib/emailSignature";
import { composeEmailButtonLabel } from "../../lib/paintUserSettings";
export function TransmittalEmailRelayModal({ project, transmittal, composeEmailMethod = "gmail", signature, logoUrl = "", onClose, onDone, }) {
    const isHand = transmittal.delivery_method === "Hand Delivered";
    const [details, setDetails] = useState(() => defaultEmailRelayDetails(transmittal));
    const [includeSignature, setIncludeSignature] = useState(false);
    const [message, setMessage] = useState(null);
    const effectiveLogoUrl = resolveEmailSignatureLogoUrl(signature, logoUrl);
    const activeSignature = includeSignature ? signature : undefined;
    const preview = useMemo(() => buildEmailRelayPlainBody(project, transmittal, details, activeSignature), [project, transmittal, details, activeSignature]);
    function patch(partial) {
        setDetails((d) => ({ ...d, ...partial }));
    }
    function onOpenMailto(e) {
        e.preventDefault();
        void (async () => {
            const result = await openEmailRelayMailto(project, transmittal, details, composeEmailMethod, activeSignature, effectiveLogoUrl);
            const msg = result.warning ??
                "Compose opened (empty body) — press Ctrl+V to paste formatted HTML, then attach transmittal PDF(s).";
            setMessage(msg);
            onDone?.(msg);
        })();
    }
    async function onCopyHtml() {
        await copyEmailRelayHtml(project, transmittal, details, activeSignature, effectiveLogoUrl);
        setMessage("Formatted HTML copied — paste with Ctrl+V in the empty compose body, then attach PDFs.");
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack transmittal-email-relay-modal", role: "dialog", "aria-labelledby": "transmittal-email-relay-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "transmittal-email-relay-title", children: "Email Relay \u2013 Delivery Details" }), _jsxs("form", { className: "stack", onSubmit: onOpenMailto, children: [_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: includeSignature, onChange: (e) => setIncludeSignature(e.target.checked) }), "Include signature"] }), _jsxs("section", { className: "stack", children: [_jsx("h4", { className: "transmittal-relay-section-title", children: "Delivery details" }), isHand ? (_jsxs(_Fragment, { children: [_jsxs("label", { children: ["Delivered To", _jsx("input", { value: details.delivered_to ?? "", onChange: (e) => patch({ delivered_to: e.target.value }), placeholder: "Recipient or location" })] }), _jsxs("label", { children: ["Date Delivered", _jsx("input", { value: details.date_delivered ?? "", onChange: (e) => patch({ date_delivered: e.target.value }), placeholder: "June 16, 2026" })] })] })) : (_jsxs(_Fragment, { children: [_jsxs("p", { className: "muted small", children: ["Delivery method on transmittal: ", _jsx("strong", { children: transmittal.delivery_method })] }), _jsxs("label", { children: ["Tracking Number", _jsx("input", { value: details.tracking ?? "", onChange: (e) => patch({ tracking: e.target.value }), placeholder: "Optional" })] }), _jsxs("label", { children: ["Est. Delivery", _jsx("input", { value: details.est_delivery ?? "", onChange: (e) => patch({ est_delivery: e.target.value }), placeholder: "Optional" })] })] }))] }), _jsxs("section", { className: "stack", children: [_jsx("h4", { className: "transmittal-relay-section-title", children: "Message preview (plain text)" }), _jsx("pre", { className: "transmittal-relay-preview", children: preview })] }), message && _jsx("div", { className: "banner banner-ok", children: message }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "submit", className: "btn btn-primary", children: composeEmailButtonLabel(composeEmailMethod) }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => void onCopyHtml(), children: "Copy HTML" }), _jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Close" })] })] })] }) }));
}
