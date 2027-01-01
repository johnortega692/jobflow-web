import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useMemo, useState } from "react";
import { EmailAddressWarning } from "../EmailAddressWarning";
import { searchMaterialVendors } from "../../lib/contactDirectory";
export function VendorOrderModal({ title, vendors, onConfirm, onClose }) {
    const [vendor, setVendor] = useState("");
    const [email, setEmail] = useState("");
    const [error, setError] = useState(null);
    const matches = useMemo(() => searchMaterialVendors(vendors, vendor), [vendor, vendors]);
    const datalistOptions = useMemo(() => {
        const names = new Set();
        for (const v of vendors) {
            if (v.name.trim())
                names.add(v.name.trim());
            for (const part of v.products.split(",")) {
                const p = part.trim();
                if (p)
                    names.add(p);
            }
        }
        return [...names].sort((a, b) => a.localeCompare(b));
    }, [vendors]);
    function lookup() {
        if (!matches.length) {
            setError("No vendor match. Search by contact name or product (e.g. Maharam). Add vendors under Settings.");
            return;
        }
        const hit = matches[0];
        setVendor(hit.products.trim() || hit.name);
        setEmail(hit.email);
        setError(null);
    }
    function confirm() {
        const name = vendor.trim();
        if (!name) {
            setError("Enter a vendor or product name.");
            return;
        }
        onConfirm(name, email.trim());
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack", role: "dialog", "aria-labelledby": "vendor-order-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "vendor-order-title", children: title }), _jsxs("p", { className: "muted small", children: ["Only items with the ", _jsx("strong", { children: "Order" }), " checkbox checked will be included. Look up by vendor name or product line."] }), _jsxs("label", { children: ["Vendor / product", _jsxs("div", { className: "row-gap", children: [_jsx("input", { className: "flex-1", value: vendor, onChange: (e) => {
                                        setVendor(e.target.value);
                                        setError(null);
                                    }, list: "vendor-order-list" }), _jsx("button", { type: "button", className: "btn btn-secondary btn-small", onClick: lookup, children: "Look up" })] }), _jsx("datalist", { id: "vendor-order-list", children: datalistOptions.map((name) => (_jsx("option", { value: name }, name))) })] }), matches.length > 1 && (_jsxs("p", { className: "muted small", children: [matches.length, " matches \u2014 using first: ", matches[0].name, matches[0].products ? ` (${matches[0].products})` : ""] })), _jsxs("label", { children: ["Vendor email (optional)", _jsx("input", { value: email, onChange: (e) => setEmail(e.target.value) }), _jsx(EmailAddressWarning, { value: email, compact: true })] }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: confirm, children: "Continue" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
