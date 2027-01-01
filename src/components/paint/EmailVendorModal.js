import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { resolveEmailSignatureLogoUrl } from "../../lib/emailSignature";
import { composeEmailButtonLabel } from "../../lib/paintUserSettings";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { buildAtticStockEmailHtmlBody, buildAtticStockEmailPlainBody, buildAtticStockEmailSubject, openGmailComposeWithHtml, buildPrepEmailHtmlBody, buildPrepEmailPlainBody, buildPrepEmailSubject, buildVendorEmailHtmlBody, buildVendorEmailPlainBody, buildVendorEmailSubject, copyHtmlToClipboard, vendorRecipientEmails, } from "../../lib/paintVendorEmail";
import { brushoutColorLine, brushoutOrderLineStatus, defaultBrushoutOrderSelection, } from "../../lib/paintBrushouts";
const ORDER_STATUS_LABEL = {
    new: "New",
    switched: "Switched",
    unchanged: "On list",
};
function orderStatusClass(status) {
    if (status === "unchanged")
        return "brushout-status-pill brushout-status-pill--on-sheet";
    if (status === "switched")
        return "brushout-status-pill brushout-status-pill--revised";
    return "brushout-status-pill brushout-status-pill--new";
}
export function EmailVendorModal({ jobNumber, jobName, items, submittalType, vendors = [], defaultQty, signature, logoUrl = "", superName = "", superEmail = "", superRoleLabel = "super", staffSuperName = "", staffSuperEmail = "", staffSuperRoleLabel = "Super", foremanName = "", foremanEmail = "", composeEmailMethod = "gmail", mode = "brushout", atticCustomItems = [], prepSite = "", prepGc = "", previouslyOrderedItems = [], includeItemFloor = true, onOrderVendor, onClose, }) {
    const isAtticStock = mode === "attic_stock";
    const isPrep = mode === "prep";
    const showItemPicker = !isAtticStock;
    const atticPaintItems = items;
    const paintItems = items;
    const [vendorIdx, setVendorIdx] = useState("");
    const [subject] = useState(() => {
        if (isAtticStock)
            return buildAtticStockEmailSubject(jobNumber, jobName);
        if (isPrep)
            return buildPrepEmailSubject(prepSite);
        return buildVendorEmailSubject(jobNumber, jobName, submittalType);
    });
    const [includeSuperCc, setIncludeSuperCc] = useState(Boolean(superEmail.trim()));
    const [includeStaffSuperCc, setIncludeStaffSuperCc] = useState(Boolean(staffSuperEmail.trim()));
    const [includeForemanCc, setIncludeForemanCc] = useState(Boolean(foremanEmail.trim()));
    const [includeSignature, setIncludeSignature] = useState(false);
    const [message, setMessage] = useState(null);
    const [openingGmail, setOpeningGmail] = useState(false);
    const { settings, branding } = useLetterhead();
    const effectiveLogoUrl = resolveEmailSignatureLogoUrl(signature, logoUrl, settings.logo_url, branding.logoUrl);
    useEffect(() => {
        setIncludeSuperCc(Boolean(superEmail.trim()));
    }, [superEmail]);
    useEffect(() => {
        setIncludeStaffSuperCc(Boolean(staffSuperEmail.trim()));
    }, [staffSuperEmail]);
    useEffect(() => {
        setIncludeForemanCc(Boolean(foremanEmail.trim()));
    }, [foremanEmail]);
    const vendor = vendorIdx === "" ? undefined : vendors[vendorIdx];
    const activeSignature = includeSignature ? signature : undefined;
    const ccList = useMemo(() => {
        const list = [];
        const pushUnique = (email) => {
            const addr = email.trim();
            if (addr && !list.includes(addr))
                list.push(addr);
        };
        if (includeForemanCc) {
            for (const email of foremanEmail.split(/[,;]/))
                pushUnique(email);
        }
        if (includeStaffSuperCc)
            pushUnique(staffSuperEmail);
        if (includeSuperCc)
            pushUnique(superEmail);
        return list;
    }, [foremanEmail, staffSuperEmail, superEmail, includeForemanCc, includeStaffSuperCc, includeSuperCc]);
    const colorRows = useMemo(() => paintItems
        .map((item, index) => ({
        item,
        index,
        line: brushoutColorLine(includeItemFloor ? item : { ...item, floor: "" }),
        productLine: [item.product.trim(), item.sheen.trim()].filter(Boolean).join(" · "),
        missingProduct: Boolean(item.color.trim()) && !item.product.trim(),
        status: brushoutOrderLineStatus(item, previouslyOrderedItems),
    }))
        .filter((row) => row.line), [paintItems, previouslyOrderedItems, includeItemFloor]);
    const [selected, setSelected] = useState(() => defaultBrushoutOrderSelection(paintItems, previouslyOrderedItems));
    useEffect(() => {
        setSelected(defaultBrushoutOrderSelection(paintItems, previouslyOrderedItems));
    }, [paintItems, previouslyOrderedItems]);
    const orderItems = useMemo(() => {
        const picked = showItemPicker ? paintItems.filter((_, index) => selected.has(index)) : paintItems;
        if (includeItemFloor)
            return picked;
        return picked.map((item) => ({ ...item, floor: "" }));
    }, [paintItems, selected, showItemPicker, includeItemFloor]);
    function toggleColor(index) {
        setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(index))
                next.delete(index);
            else
                next.add(index);
            return next;
        });
    }
    function selectPreset(mode) {
        if (mode === "none") {
            setSelected(new Set());
            return;
        }
        if (mode === "all") {
            setSelected(new Set(colorRows.map((row) => row.index)));
            return;
        }
        setSelected(new Set(colorRows
            .filter((row) => row.status === "new" || row.status === "switched")
            .map((row) => row.index)));
    }
    const hasPreviousOrder = previouslyOrderedItems.some((item) => item.color.trim());
    const selectedCount = colorRows.filter((row) => selected.has(row.index)).length;
    const missingProductCount = useMemo(() => orderItems.filter((item) => item.color.trim() && !item.product.trim()).length, [orderItems]);
    const plainBody = useMemo(() => {
        if (!vendor)
            return "";
        if (isAtticStock) {
            return buildAtticStockEmailPlainBody(vendor, jobNumber, jobName, atticPaintItems, atticCustomItems, activeSignature);
        }
        if (isPrep) {
            return buildPrepEmailPlainBody(vendor, prepSite, prepGc, orderItems, defaultQty, activeSignature);
        }
        return buildVendorEmailPlainBody(vendor, jobNumber, jobName, orderItems, submittalType, defaultQty, activeSignature);
    }, [
        vendor,
        isAtticStock,
        isPrep,
        jobNumber,
        jobName,
        atticPaintItems,
        atticCustomItems,
        prepSite,
        prepGc,
        orderItems,
        submittalType,
        defaultQty,
        activeSignature,
    ]);
    const htmlBody = useMemo(() => {
        if (!vendor)
            return "";
        if (isAtticStock) {
            return buildAtticStockEmailHtmlBody(vendor, jobNumber, jobName, atticPaintItems, atticCustomItems, activeSignature, effectiveLogoUrl);
        }
        if (isPrep) {
            return buildPrepEmailHtmlBody(vendor, prepSite, prepGc, orderItems, defaultQty, activeSignature, effectiveLogoUrl);
        }
        return buildVendorEmailHtmlBody(vendor, jobNumber, jobName, orderItems, submittalType, defaultQty, activeSignature, effectiveLogoUrl);
    }, [
        vendor,
        isAtticStock,
        isPrep,
        jobNumber,
        jobName,
        atticPaintItems,
        atticCustomItems,
        prepSite,
        prepGc,
        orderItems,
        submittalType,
        defaultQty,
        activeSignature,
        effectiveLogoUrl,
    ]);
    async function rememberOrderVendor() {
        if (!vendor || isAtticStock || isPrep || !onOrderVendor)
            return;
        try {
            await onOrderVendor(vendor);
        }
        catch {
            /* The order email still goes out if the vendor save fails. */
        }
    }
    async function copyHtml() {
        if (!vendor)
            return;
        await rememberOrderVendor();
        await copyHtmlToClipboard(htmlBody, plainBody);
        setMessage("HTML copied — paste into your email body.");
    }
    async function openCompose() {
        if (!vendor)
            return;
        await rememberOrderVendor();
        setOpeningGmail(true);
        setMessage(null);
        try {
            const to = vendorRecipientEmails(vendor);
            await openGmailComposeWithHtml({
                to,
                cc: ccList,
                subject,
                htmlBody,
                plainFallback: plainBody,
                method: composeEmailMethod,
            });
            setMessage(composeEmailMethod === "mailto"
                ? "Opened in your mail app — paste HTML into the body if needed."
                : "Gmail opened — paste HTML into the body (Ctrl+V).");
        }
        catch (e) {
            setMessage(e instanceof Error ? e.message : "Could not open compose.");
        }
        finally {
            setOpeningGmail(false);
        }
    }
    if (!isAtticStock && !isPrep) {
        const ccPeople = [
            foremanEmail.trim()
                ? {
                    key: "foreman",
                    name: foremanName.trim() || foremanEmail.trim(),
                    role: "Foreman",
                    on: includeForemanCc,
                    toggle: () => setIncludeForemanCc((v) => !v),
                }
                : null,
            staffSuperEmail.trim()
                ? {
                    key: "staff-super",
                    name: staffSuperName.trim() || staffSuperEmail.trim(),
                    role: staffSuperRoleLabel,
                    on: includeStaffSuperCc,
                    toggle: () => setIncludeStaffSuperCc((v) => !v),
                }
                : null,
            superEmail.trim()
                ? {
                    key: "super",
                    name: superName.trim() || superEmail.trim(),
                    role: superRoleLabel,
                    on: includeSuperCc,
                    toggle: () => setIncludeSuperCc((v) => !v),
                }
                : null,
        ].filter((person) => Boolean(person));
        return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card ob-dialog", role: "dialog", "aria-labelledby": "email-vendor-title", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "ob-head", children: [_jsxs("div", { children: [_jsx("h2", { id: "email-vendor-title", children: "Order brushouts" }), _jsx("p", { children: [jobName.trim() || "Project", "Interior paint"].join(" · ") })] }), _jsx("button", { type: "button", className: "ob-close", "aria-label": "Close", onClick: onClose, children: "\u00D7" })] }), _jsxs("div", { className: "ob-field", children: [_jsx("span", { children: "To" }), _jsxs("select", { value: vendorIdx, disabled: !vendors.length, "aria-label": "Vendor", onChange: (e) => {
                                    const next = e.target.value;
                                    setVendorIdx(next === "" ? "" : Number(next));
                                }, children: [_jsx("option", { value: "", children: "Select vendor\u2026" }), vendors.map((v, i) => (_jsxs("option", { value: i, children: [v.name, " (", v.brand, ") \u2014 ", v.vendor_email] }, `${v.vendor_email}-${i}`)))] })] }), ccPeople.length > 0 ? (_jsxs("div", { className: "ob-field ob-field--cc", children: [_jsx("span", { children: "Cc" }), _jsxs("div", { className: "ob-cc", children: [ccPeople.map((person) => (_jsxs("button", { type: "button", className: `ob-cc-chip${person.on ? " is-on" : ""}`, "aria-pressed": person.on, onClick: person.toggle, children: [_jsx("strong", { children: person.name }), _jsxs("span", { children: ["\u00B7 ", person.role] })] }, person.key))), _jsx("span", { className: "ob-cc-note", children: "from job setup" })] })] })) : null, _jsxs("section", { className: "ob-colors", children: [_jsxs("div", { className: "ob-colors-head", children: [_jsxs("p", { children: [_jsx("strong", { children: "Colors" }), _jsxs("span", { children: [selectedCount, " of ", colorRows.length, " selected"] })] }), _jsxs("div", { className: "ob-colors-actions", children: [hasPreviousOrder ? (_jsx("button", { type: "button", onClick: () => selectPreset("changes"), children: "New & switched" })) : null, _jsx("button", { type: "button", onClick: () => selectPreset("all"), children: "Select all" }), _jsx("button", { type: "button", onClick: () => selectPreset("none"), children: "None" })] })] }), _jsx("div", { className: "ob-color-list", role: "list", children: colorRows.length === 0 ? (_jsx("p", { className: "muted small", children: "No paint colors on this list yet." })) : (colorRows.map(({ index, item, productLine, missingProduct, status }) => (_jsxs("label", { className: "ob-color", role: "listitem", children: [_jsx("input", { type: "checkbox", checked: selected.has(index), onChange: () => toggleColor(index) }), _jsx("span", { className: "ob-letter", children: item.label.trim() || "•" }), _jsxs("span", { className: "ob-color-copy", children: [_jsx("span", { className: "ob-color-name", children: item.color.trim() || "Color" }), _jsx("span", { className: `ob-color-meta${missingProduct ? " is-missing" : ""}`, children: missingProduct ? "Missing product" : productLine || "No product / sheen" })] }), hasPreviousOrder ? _jsx("span", { className: orderStatusClass(status), children: ORDER_STATUS_LABEL[status] }) : null] }, `brushout-color-${index}`)))) })] }), missingProductCount > 0 ? (_jsxs("div", { className: "banner banner-warn", children: [missingProductCount, " selected color", missingProductCount === 1 ? "" : "s", " ", missingProductCount === 1 ? "has" : "have", " no product. The vendor email will show a blank Product column for ", missingProductCount === 1 ? "that row" : "those rows", "."] })) : null, _jsxs("div", { className: "ob-sign-row", children: [_jsx("button", { type: "button", role: "switch", className: `sched-toggle${includeSignature ? " is-on" : ""}`, "aria-checked": includeSignature, "aria-label": "Include my email signature", onClick: () => setIncludeSignature((on) => !on), children: _jsx("span", { className: "sched-toggle-knob" }) }), _jsx("span", { children: "Include my email signature" }), _jsx(Link, { to: "/settings", state: { tab: "email-signature" }, className: "ob-edit-link", onClick: onClose, children: "Edit signature" })] }), _jsxs("div", { className: "ob-hint", children: [_jsxs("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2", "aria-hidden": true, children: [_jsx("rect", { x: "8", y: "8", width: "12", height: "12", rx: "2" }), _jsx("path", { d: "M4 16V6a2 2 0 0 1 2-2h10" })] }), _jsxs("p", { children: ["The order table is copied for you. When your mail app opens, click in the body and press ", _jsx("kbd", { children: "Ctrl+V" }), "."] })] }), message ? _jsx("div", { className: "banner banner-ok", children: message }) : null, _jsxs("div", { className: "ob-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", disabled: !vendor || (selectedCount === 0), onClick: () => void copyHtml(), children: "Copy HTML" }), _jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-primary", disabled: !vendor || openingGmail || selectedCount === 0, onClick: () => void openCompose(), children: openingGmail ? "Opening…" : composeEmailButtonLabel(composeEmailMethod) })] })] }) }));
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack paint-email-modal", role: "dialog", "aria-labelledby": "email-vendor-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h2", { id: "email-vendor-title", children: isAtticStock ? "Email vendor" : "Order Brushouts" }), _jsxs("label", { children: ["Vendor", _jsxs("select", { value: vendorIdx, disabled: !vendors.length, onChange: (e) => {
                                const next = e.target.value;
                                setVendorIdx(next === "" ? "" : Number(next));
                            }, children: [_jsx("option", { value: "", children: "Select vendor\u2026" }), vendors.map((v, i) => (_jsxs("option", { value: i, children: [v.name, " (", v.brand, ") \u2014 ", v.vendor_email] }, `${v.vendor_email}-${i}`)))] })] }), _jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: includeSignature, onChange: (e) => setIncludeSignature(e.target.checked) }), "Include signature"] }), (superEmail.trim() || staffSuperEmail.trim() || foremanEmail.trim()) && (_jsxs("fieldset", { className: "stack", children: [_jsx("legend", { className: "paint-col-head", children: "CC recipients (Job setup)" }), foremanEmail.trim() ? (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: includeForemanCc, onChange: (e) => setIncludeForemanCc(e.target.checked) }), foremanName.trim()
                                    ? `${foremanName.trim()} (${foremanEmail.trim()})`
                                    : foremanEmail.trim(), " ", "\u2014 foreman"] })) : null, staffSuperEmail.trim() ? (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: includeStaffSuperCc, onChange: (e) => setIncludeStaffSuperCc(e.target.checked) }), staffSuperName.trim()
                                    ? `${staffSuperName.trim()} (${staffSuperEmail.trim()})`
                                    : staffSuperEmail.trim(), " ", "\u2014 ", staffSuperRoleLabel] })) : null, superEmail.trim() ? (_jsxs("label", { className: "check", children: [_jsx("input", { type: "checkbox", checked: includeSuperCc, onChange: (e) => setIncludeSuperCc(e.target.checked) }), superName.trim()
                                    ? `${superName.trim()} (${superEmail.trim()})`
                                    : superEmail.trim(), " ", "\u2014 ", superRoleLabel] })) : null] })), showItemPicker && (_jsxs("fieldset", { className: "stack", children: [_jsxs("legend", { className: "paint-col-head", children: ["Colors in this order (", selectedCount, " of ", colorRows.length, ")"] }), _jsxs("div", { className: "row-gap wrap brushouts-send-presets", children: [hasPreviousOrder ? (_jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => selectPreset("changes"), children: "New & switched" })) : null, _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => selectPreset("all"), children: "All" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-sm", onClick: () => selectPreset("none"), children: "None" })] }), _jsx("div", { className: "brushouts-send-list", role: "list", children: colorRows.length === 0 ? (_jsx("p", { className: "muted small", children: "No paint colors on this list yet." })) : (colorRows.map(({ index, line, productLine, missingProduct, status }) => (_jsxs("label", { className: "brushouts-send-row check", role: "listitem", children: [_jsx("input", { type: "checkbox", checked: selected.has(index), onChange: () => toggleColor(index) }), _jsxs("span", { className: "brushouts-send-row-main", children: [_jsx("span", { className: "brushouts-send-color", children: line }), _jsx("span", { className: `brushouts-send-meta${missingProduct ? " brushouts-send-meta--missing" : ""}`, children: missingProduct ? "Missing product" : productLine || "No product / sheen" })] }), hasPreviousOrder ? _jsx("span", { className: orderStatusClass(status), children: ORDER_STATUS_LABEL[status] }) : null] }, `brushout-color-${index}`)))) })] })), missingProductCount > 0 ? (_jsxs("div", { className: "banner banner-warn", children: [missingProductCount, " selected color", missingProductCount === 1 ? "" : "s", " ", missingProductCount === 1 ? "has" : "have", " no product. The vendor email will show a blank Product column for ", missingProductCount === 1 ? "that row" : "those rows", "."] })) : null, vendor && isAtticStock ? (_jsxs("div", { className: "stack", children: [_jsx("p", { className: "paint-col-head", children: "Message preview" }), _jsx("div", { className: "paint-email-html-preview paint-email-html-preview--full", dangerouslySetInnerHTML: { __html: htmlBody } })] })) : null, vendor ? (_jsxs("p", { className: "muted small", children: ["Formatted HTML is copied automatically \u2014 compose opens ", _jsx("strong", { children: "empty" }), ". Click in the body and press", " ", _jsx("strong", { children: "Ctrl+V" }), " for tables", includeSignature ? " and signature" : "", ". Use ", _jsx("strong", { children: "Copy HTML" }), " ", "to copy again."] })) : isAtticStock ? (_jsx("p", { className: "muted small", children: "Select a vendor to preview the email table, including Product and Sheen." })) : (_jsx("p", { className: "muted small", children: "Select a vendor to build the email." })), message && _jsx("div", { className: "banner banner-ok", children: message }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: !vendor || openingGmail || (showItemPicker && selectedCount === 0), onClick: () => void openCompose(), children: openingGmail ? "Opening…" : composeEmailButtonLabel(composeEmailMethod) }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: !vendor || (showItemPicker && selectedCount === 0), onClick: () => void copyHtml(), children: "Copy HTML" }), _jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Close" })] })] }) }));
}
