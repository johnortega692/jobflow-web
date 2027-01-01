import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { listMaterialOrderPoHistoryForProject, materialOrderScopeLabel, } from "../../lib/materialOrderPo";
function buildAddressOptions(input) {
    const candidates = [
        { id: "job", label: "Job site", value: input.jobSite.trim() },
        { id: "company", label: "Company", value: input.company.trim() },
        { id: "warehouse", label: "Warehouse", value: input.warehouse.trim() },
    ];
    const seen = new Set();
    const out = [];
    for (const opt of candidates) {
        if (!opt.value)
            continue;
        const key = opt.value.toLowerCase();
        if (seen.has(key))
            continue;
        seen.add(key);
        out.push(opt);
    }
    return out;
}
function formatHistoryLabel(entry) {
    const parts = [entry.poNumber, materialOrderScopeLabel(entry.scope)];
    if (entry.vendorLabel)
        parts.push(entry.vendorLabel);
    return parts.join(" · ");
}
export function DeliveryAddressModal({ defaultAddress, warehouseAddress, companyAddress = "", jobNumber = "", projectId = "", onRequestNextPo, onConfirm, onClose, }) {
    const options = useMemo(() => buildAddressOptions({
        jobSite: defaultAddress,
        company: companyAddress,
        warehouse: warehouseAddress,
    }), [defaultAddress, companyAddress, warehouseAddress]);
    const [address, setAddress] = useState(defaultAddress.trim() || options[0]?.value || "");
    const [poNumber, setPoNumber] = useState("");
    const [history, setHistory] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [nextPoBusy, setNextPoBusy] = useState(false);
    const [localError, setLocalError] = useState(null);
    useEffect(() => {
        if (!projectId.trim()) {
            setHistory([]);
            return;
        }
        let cancelled = false;
        setHistoryLoading(true);
        void listMaterialOrderPoHistoryForProject(projectId)
            .then((rows) => {
            if (!cancelled)
                setHistory(rows);
        })
            .catch(() => {
            if (!cancelled)
                setHistory([]);
        })
            .finally(() => {
            if (!cancelled)
                setHistoryLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [projectId]);
    const selectedId = options.find((opt) => opt.value.toLowerCase() === address.trim().toLowerCase())?.id ?? null;
    const poPlaceholder = jobNumber.trim()
        ? `e.g. ${jobNumber.trim().split(/\s+/)[0]}-001`
        : "e.g. 1058-001";
    const historySelectValue = history.some((h) => h.poNumber === poNumber.trim())
        ? poNumber.trim()
        : "";
    function applyHistoryEntry(po) {
        const entry = history.find((h) => h.poNumber === po);
        if (!entry)
            return;
        setPoNumber(entry.poNumber);
        if (entry.deliveryAddress)
            setAddress(entry.deliveryAddress);
        setLocalError(null);
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack", role: "dialog", "aria-labelledby": "delivery-address-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "delivery-address-title", children: "Delivery address" }), _jsx("p", { className: "muted small", children: "Select or enter the delivery address for this order." }), options.length > 0 && (_jsx("div", { className: "delivery-address-presets", role: "group", "aria-label": "Saved addresses", children: options.map((opt) => (_jsxs("button", { type: "button", className: `delivery-address-preset${selectedId === opt.id ? " delivery-address-preset--active" : ""}`, onClick: () => setAddress(opt.value), children: [_jsx("span", { className: "delivery-address-preset-label", children: opt.label }), _jsx("span", { className: "delivery-address-preset-value", children: opt.value })] }, opt.id))) })), _jsxs("label", { children: ["Address", _jsx("input", { value: address, onChange: (e) => setAddress(e.target.value), placeholder: "Select above or type a custom address" })] }), _jsxs("label", { children: ["PO history", _jsxs("select", { value: historySelectValue, disabled: historyLoading || history.length === 0, onChange: (e) => {
                                const value = e.target.value;
                                if (value)
                                    applyHistoryEntry(value);
                            }, "aria-label": "Previously used purchase order numbers", children: [_jsx("option", { value: "", children: historyLoading
                                        ? "Loading history…"
                                        : history.length
                                            ? "Select a previous PO…"
                                            : "No previous POs for this project" }), history.map((entry) => (_jsx("option", { value: entry.poNumber, children: formatHistoryLabel(entry) }, entry.poNumber)))] })] }), _jsxs("label", { children: ["PO#", _jsx("input", { value: poNumber, onChange: (e) => {
                                setPoNumber(e.target.value);
                                setLocalError(null);
                            }, placeholder: poPlaceholder, "aria-label": "Purchase order number" })] }), _jsx("p", { className: "muted small", children: "PO numbers are not assigned automatically. Use Get next PO for a new number, or pick one from history to regenerate a corrected PDF." }), _jsx("button", { type: "button", className: "btn btn-secondary", disabled: nextPoBusy, onClick: () => {
                        setNextPoBusy(true);
                        setLocalError(null);
                        void onRequestNextPo()
                            .then((next) => {
                            if (next.trim())
                                setPoNumber(next.trim());
                            else
                                setLocalError("Could not load the next PO number.");
                        })
                            .catch((e) => {
                            setLocalError(e instanceof Error ? e.message : "Could not load the next PO number.");
                        })
                            .finally(() => setNextPoBusy(false));
                    }, children: nextPoBusy ? "Loading…" : "Get next PO" }), localError && _jsx("div", { className: "banner banner-error", children: localError }), _jsxs("div", { className: "row-gap wrap", children: [_jsx("button", { type: "button", className: "btn btn-primary", onClick: () => {
                                const trimmed = address.trim();
                                const po = poNumber.trim();
                                if (!trimmed) {
                                    setLocalError("Enter a delivery address.");
                                    return;
                                }
                                if (!po) {
                                    setLocalError("Get next PO, pick from history, or enter a PO number before continuing.");
                                    return;
                                }
                                onConfirm(trimmed, po);
                            }, children: "Use this address" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" })] })] }) }));
}
