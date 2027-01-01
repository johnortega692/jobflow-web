import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { DEFAULT_EMAIL_SIGNATURE, resolveEmailSignatureLogoUrl, } from "../../lib/emailSignature";
import { composeEmailButtonLabel, loadPaintUserSettings, } from "../../lib/paintUserSettings";
import { copyHtmlToClipboard, openGmailComposeWithHtml, vendorRecipientEmails } from "../../lib/paintVendorEmail";
import { buildPaintSampleOrderHtmlBody, buildPaintSampleOrderPlainBody, buildPaintSampleOrderSubject, paintSampleOrderItems, } from "../../lib/paintSampleOrderEmail";
export function PaintOrderSamplesModal({ jobNumber, jobName, jobLocation, architect, specifierAddress, pmName, items, vendors, includeLocation, onClose, }) {
    const { user } = useAuth();
    const { settings, branding } = useLetterhead();
    const companyAddress = (settings.company_address || branding.companyAddress || "")
        .trim()
        .replace(/\s*\n\s*/g, ", ");
    const rows = useMemo(() => paintSampleOrderItems(items, includeLocation), [items, includeLocation]);
    const [vendorIdx, setVendorIdx] = useState("");
    const [address, setAddress] = useState(companyAddress);
    const [qty, setQty] = useState(1);
    const [selected, setSelected] = useState(() => new Set());
    const [includeSignature, setIncludeSignature] = useState(false);
    const [signature, setSignature] = useState(DEFAULT_EMAIL_SIGNATURE);
    const [composeEmailMethod, setComposeEmailMethod] = useState("gmail");
    const [message, setMessage] = useState(null);
    const [opening, setOpening] = useState(false);
    useEffect(() => {
        if (companyAddress && !address.trim())
            setAddress(companyAddress);
    }, [companyAddress, address]);
    useEffect(() => {
        if (!user?.id)
            return;
        void loadPaintUserSettings(user.id).then((saved) => {
            setComposeEmailMethod(saved.compose_email_method);
            setSignature(saved.signature);
        });
    }, [user?.id]);
    const vendor = vendorIdx === "" ? undefined : vendors[vendorIdx];
    const chosenCount = rows.filter((_, index) => selected.has(index)).length;
    const activeSignature = includeSignature ? signature : undefined;
    const logoUrl = resolveEmailSignatureLogoUrl(signature, "", settings.logo_url, branding.logoUrl);
    const email = useMemo(() => {
        const picked = rows.filter((_, index) => selected.has(index));
        if (!vendor || !picked.length)
            return null;
        const params = {
            vendor: vendor.name || vendor.brand || "Team",
            jobNumber: jobNumber.trim(),
            jobName: jobName.trim(),
            jobLocation,
            architect,
            specifierAddress,
            qty,
            shippingAddress: address,
            pmName,
            items: picked,
            signature: activeSignature,
            logoUrl,
        };
        return {
            subject: buildPaintSampleOrderSubject(jobNumber, jobName),
            plain: buildPaintSampleOrderPlainBody(params),
            html: buildPaintSampleOrderHtmlBody(params),
        };
    }, [vendor, rows, selected, jobNumber, jobName, jobLocation, architect, specifierAddress, qty, address, pmName, activeSignature, logoUrl]);
    function toggle(index) {
        setSelected((current) => {
            const next = new Set(current);
            if (next.has(index))
                next.delete(index);
            else
                next.add(index);
            return next;
        });
    }
    async function copyHtml() {
        if (!email)
            return;
        await copyHtmlToClipboard(email.html, email.plain);
        setMessage("HTML copied — paste into your email body.");
    }
    async function openCompose() {
        if (!vendor || !email)
            return;
        setOpening(true);
        setMessage(null);
        try {
            await openGmailComposeWithHtml({
                to: vendorRecipientEmails(vendor),
                cc: [],
                subject: email.subject,
                htmlBody: email.html,
                plainFallback: email.plain,
                logoUrl: includeSignature ? logoUrl : undefined,
                logoMaxWidthPx: includeSignature ? signature.logo_max_width_px : undefined,
                method: composeEmailMethod,
            });
            setMessage(composeEmailMethod === "mailto"
                ? "Opened in your mail app — paste HTML into the body if needed."
                : "Gmail opened — paste HTML into the body (Ctrl+V).");
        }
        catch (error) {
            setMessage(error instanceof Error ? error.message : "Could not open compose.");
        }
        finally {
            setOpening(false);
        }
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card ob-dialog", role: "dialog", "aria-labelledby": "paint-samples-title", onClick: (event) => event.stopPropagation(), children: [_jsxs("div", { className: "ob-head", children: [_jsxs("div", { children: [_jsx("h2", { id: "paint-samples-title", children: "Order samples" }), _jsx("p", { children: [jobName.trim() || "Project", "Mailed samples"].join(" · ") })] }), _jsx("button", { type: "button", className: "ob-close", "aria-label": "Close", onClick: onClose, children: "\u00D7" })] }), _jsxs("div", { className: "ob-field", children: [_jsx("span", { children: "To" }), _jsxs("select", { value: vendorIdx, disabled: !vendors.length, "aria-label": "Vendor", onChange: (event) => {
                                const next = event.target.value;
                                setVendorIdx(next === "" ? "" : Number(next));
                            }, children: [_jsx("option", { value: "", children: vendors.length ? "Select vendor…" : "No paint vendors in Settings" }), vendors.map((row, index) => (_jsxs("option", { value: index, children: [row.name, " (", row.brand, ") \u2014 ", row.vendor_email] }, `${row.vendor_email}-${index}`)))] })] }), _jsxs("div", { className: "ob-field", children: [_jsx("span", { children: "Ship" }), _jsx("input", { "aria-label": "Ship samples to", value: address, onChange: (event) => setAddress(event.target.value), placeholder: "Office address" })] }), _jsxs("div", { className: "ob-field", children: [_jsx("span", { children: "Qty" }), _jsx("input", { "aria-label": "Samples of each color", type: "number", min: 1, value: qty, onChange: (event) => setQty(Math.max(1, Number(event.target.value) || 1)) })] }), _jsxs("section", { className: "ob-colors", children: [_jsxs("div", { className: "ob-colors-head", children: [_jsxs("p", { children: [_jsx("strong", { children: "Colors" }), _jsxs("span", { children: [chosenCount, " of ", rows.length, " selected"] })] }), _jsxs("div", { className: "ob-colors-actions", children: [_jsx("button", { type: "button", onClick: () => setSelected(new Set(rows.map((_, index) => index))), children: "Select all" }), _jsx("button", { type: "button", onClick: () => setSelected(new Set()), children: "None" })] })] }), _jsx("div", { className: "ob-color-list", role: "list", children: rows.length === 0 ? (_jsx("p", { className: "muted small", children: "No paint colors on this list yet." })) : (rows.map((row, index) => (_jsxs("label", { className: "ob-color", role: "listitem", children: [_jsx("input", { type: "checkbox", checked: selected.has(index), onChange: () => toggle(index) }), _jsx("span", { className: "ob-letter", children: row.label || "•" }), _jsxs("span", { className: "ob-color-copy", children: [_jsx("span", { className: "ob-color-name", children: row.color || "Color" }), _jsx("span", { className: "ob-color-meta", children: [row.product, row.sheen].filter(Boolean).join(" · ") || "No product / sheen" })] })] }, `paint-sample-${index}`)))) })] }), _jsxs("div", { className: "ob-sign-row", children: [_jsx("button", { type: "button", role: "switch", className: `sched-toggle${includeSignature ? " is-on" : ""}`, "aria-checked": includeSignature, "aria-label": "Include my email signature", onClick: () => setIncludeSignature((on) => !on), children: _jsx("span", { className: "sched-toggle-knob" }) }), _jsx("span", { children: "Include my email signature" }), _jsx(Link, { to: "/settings", state: { tab: "email-signature" }, className: "ob-edit-link", onClick: onClose, children: "Edit signature" })] }), message ? _jsx("div", { className: "banner banner-ok", children: message }) : null, _jsxs("div", { className: "ob-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: !email, onClick: () => void copyHtml(), children: "Copy HTML" }), _jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-primary", disabled: !email || opening, onClick: () => void openCompose(), children: opening ? "Opening…" : composeEmailButtonLabel(composeEmailMethod) })] })] }) }));
}
