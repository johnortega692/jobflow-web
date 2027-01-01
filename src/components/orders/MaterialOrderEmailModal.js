import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { DEFAULT_EMAIL_SIGNATURE, resolveEmailSignatureLogoUrl, } from "../../lib/emailSignature";
import { buildMaterialOrderEmailHtmlBody, buildMaterialOrderEmailPlainBody, buildMaterialOrderEmailSubject, } from "../../lib/materialOrderEmail";
import { composeEmailButtonLabel, loadPaintUserSettings, } from "../../lib/paintUserSettings";
import { copyHtmlToClipboard, openGmailComposeWithHtml, } from "../../lib/paintVendorEmail";
export function MaterialOrderEmailModal({ materialType, jobNumber, jobName, poNumber, deliveryAddress, specifier, items, delivery, vendors, onDownloadPdfs, onClose, }) {
    const { user } = useAuth();
    const { settings, branding } = useLetterhead();
    const [vendorIdx, setVendorIdx] = useState("");
    const [subject, setSubject] = useState(() => buildMaterialOrderEmailSubject(materialType, jobNumber, jobName));
    const [includeSignature, setIncludeSignature] = useState(false);
    const [signature, setSignature] = useState(DEFAULT_EMAIL_SIGNATURE);
    const [composeEmailMethod, setComposeEmailMethod] = useState("gmail");
    const [message, setMessage] = useState(null);
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        setSubject(buildMaterialOrderEmailSubject(materialType, jobNumber, jobName));
    }, [materialType, jobNumber, jobName]);
    useEffect(() => {
        if (!user?.id)
            return;
        void loadPaintUserSettings(user.id).then((s) => {
            setComposeEmailMethod(s.compose_email_method);
            setSignature(s.signature);
        });
    }, [user?.id]);
    const vendor = vendorIdx === "" ? undefined : vendors[vendorIdx];
    const activeSignature = includeSignature ? signature : undefined;
    const effectiveLogoUrl = resolveEmailSignatureLogoUrl(signature, "", settings.logo_url, branding.logoUrl);
    const manufacturer = items[0]?.manufacturer.trim() || "";
    const emailParams = useMemo(() => {
        if (!vendor)
            return null;
        return {
            materialType,
            jobNumber,
            jobName,
            poNumber,
            deliveryAddress,
            specifier,
            manufacturer,
            items,
            delivery,
            signature: activeSignature,
            logoUrl: effectiveLogoUrl,
        };
    }, [
        vendor,
        materialType,
        jobNumber,
        jobName,
        poNumber,
        deliveryAddress,
        specifier,
        manufacturer,
        items,
        delivery,
        activeSignature,
        effectiveLogoUrl,
    ]);
    const plainBody = useMemo(() => (emailParams ? buildMaterialOrderEmailPlainBody(emailParams) : ""), [emailParams]);
    const htmlBody = useMemo(() => (emailParams ? buildMaterialOrderEmailHtmlBody(emailParams) : ""), [emailParams]);
    async function copyHtml() {
        if (!emailParams)
            return;
        await copyHtmlToClipboard(htmlBody, plainBody);
        setMessage("HTML copied — paste into your email body.");
    }
    async function openCompose() {
        if (!vendor || !emailParams)
            return;
        setBusy(true);
        setMessage(null);
        try {
            await onDownloadPdfs(vendor);
            const to = vendor.email.trim() ? [vendor.email.trim()] : [];
            await openGmailComposeWithHtml({
                to,
                cc: [],
                subject,
                htmlBody,
                plainFallback: plainBody,
                logoUrl: includeSignature ? effectiveLogoUrl : undefined,
                logoMaxWidthPx: includeSignature ? signature.logo_max_width_px : undefined,
                method: composeEmailMethod,
            });
            setMessage(composeEmailMethod === "mailto"
                ? "PDF downloaded and mail app opened — attach the PDF, then paste HTML into the body."
                : "PDF downloaded and Gmail opened — attach the PDF, then paste HTML (Ctrl+V).");
        }
        catch (e) {
            setMessage(e instanceof Error ? e.message : "Could not prepare order email.");
        }
        finally {
            setBusy(false);
        }
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card paint-email-modal paint-email-modal--sticky-actions", role: "dialog", "aria-labelledby": "material-order-email-title", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "paint-email-modal-scroll stack", children: [_jsx("h2", { id: "material-order-email-title", children: "Email order" }), _jsxs("label", { children: ["Vendor", _jsxs("select", { value: vendorIdx, disabled: !vendors.length, onChange: (e) => {
                                        const next = e.target.value;
                                        setVendorIdx(next === "" ? "" : Number(next));
                                    }, children: [_jsx("option", { value: "", children: vendors.length ? "Select vendor…" : "No material vendors in Settings" }), vendors.map((v, i) => (_jsxs("option", { value: i, children: [v.name, v.products.trim() ? ` (${v.products.trim()})` : "", v.email.trim() ? ` — ${v.email.trim()}` : ""] }, `${v.email}-${v.name}-${i}`)))] })] }), _jsxs("label", { children: ["Subject", _jsx("input", { value: subject, onChange: (e) => setSubject(e.target.value) })] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: includeSignature, onChange: (e) => setIncludeSignature(e.target.checked) }), "Include signature"] }), _jsxs("div", { className: "stack", children: [_jsx("p", { className: "paint-col-head", children: "Message preview" }), _jsx("div", { className: "paint-email-html-preview paint-email-html-preview--full", dangerouslySetInnerHTML: {
                                        __html: htmlBody || "<p class='muted'>Select a vendor to preview.</p>",
                                    } }), _jsxs("p", { className: "muted small", children: ["Order PDF downloads first \u2014 attach it in your email. Formatted HTML is copied automatically; compose opens ", _jsx("strong", { children: "empty" }), " \u2014 press ", _jsx("strong", { children: "Ctrl+V" }), " in the body."] })] }), message && (_jsx("div", { className: `banner ${message.toLowerCase().includes("could not") ? "banner-error" : "banner-ok"}`, children: message }))] }), _jsxs("div", { className: "paint-email-modal-sticker row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !vendor || busy, onClick: () => void openCompose(), children: busy ? "Preparing…" : composeEmailButtonLabel(composeEmailMethod) }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: !vendor || busy, onClick: () => void copyHtml(), children: "Copy HTML" }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: busy, onClick: onClose, children: "Close" })] })] }) }));
}
