import { jsxs as _jsxs, jsx as _jsx } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { deleteOrderReceiptImage, listOrderReceiptImages, } from "../../lib/fieldToolsPoTracker";
import { ReceiptImageViewer } from "./ReceiptImageViewer";
export function LastMinReceiptsModal({ orderId, poNumber, onClose, onReceiptCount }) {
    const { isAdmin } = useAuth();
    const [receipts, setReceipts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [printSlot, setPrintSlot] = useState(null);
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        void listOrderReceiptImages(orderId)
            .then((rows) => {
            if (!cancelled)
                setReceipts(rows);
        })
            .catch((e) => {
            if (!cancelled)
                setError(e instanceof Error ? e.message : "Could not load receipts.");
        })
            .finally(() => {
            if (!cancelled)
                setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [orderId]);
    async function deleteReceipt(receiptId) {
        await deleteOrderReceiptImage(receiptId);
        const next = receipts.filter((row) => row.id !== receiptId);
        setReceipts(next);
        onReceiptCount?.(next.length);
    }
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack field-tools-order-modal field-tools-order-modal-wide", role: "dialog", "aria-labelledby": "last-min-receipts-title", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "row-between wrap", children: [_jsx("div", { children: _jsxs("h3", { id: "last-min-receipts-title", children: ["Receipt \u00B7 PO# ", poNumber] }) }), _jsxs("div", { className: "receipt-modal-actions", children: [_jsx("span", { ref: setPrintSlot, className: "receipt-modal-print-slot" }), _jsx("button", { type: "button", className: "btn btn-ghost btn-icon", "aria-label": "Close", title: "Close", onClick: onClose, children: _jsxs("svg", { width: "18", height: "18", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", "aria-hidden": true, children: [_jsx("line", { x1: "6", y1: "6", x2: "18", y2: "18" }), _jsx("line", { x1: "18", y1: "6", x2: "6", y2: "18" })] }) })] })] }), loading && _jsx("p", { className: "muted", children: "Loading receipt\u2026" }), error && _jsx("div", { className: "banner banner-error", children: error }), !loading && !error && receipts.length === 0 && (_jsx("p", { className: "muted", children: "No receipt was saved with this order." })), _jsx(ReceiptImageViewer, { receipts: receipts, poNumber: poNumber, onDelete: isAdmin ? deleteReceipt : undefined, printTarget: printSlot })] }) }));
}
