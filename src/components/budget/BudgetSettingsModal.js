import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { BudgetBucketsPanel } from "./BudgetBucketsModal";
export function BudgetBucketsModal({ userId, library, draft, onClose, onChange, onLibraryChange, canEditCatalog = false, }) {
    const { isAdmin } = useAuth();
    const [error, setError] = useState(null);
    return (_jsx("div", { className: "modal-backdrop", onClick: onClose, children: _jsxs("div", { className: "modal card stack budget-modal budget-modal-wide budget-settings-modal", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "row-between", children: [_jsx("h2", { children: "Buckets" }), _jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, "aria-label": "Close", children: "\u2715" })] }), _jsxs("p", { className: "muted small", children: ["Load a company template or edit buckets for this job.", isAdmin && (_jsxs(_Fragment, { children: [" ", "Cost codes and classes are in", " ", _jsx(Link, { to: "/settings", state: { tab: "budget" }, children: "Settings \u2192 Budget" }), "."] }))] }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsx(BudgetBucketsPanel, { userId: userId, library: library, draft: draft, onChange: onChange, onLibraryChange: onLibraryChange, onError: setError, canEditCatalog: canEditCatalog }), _jsxs("div", { className: "row-between budget-settings-footer", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Done" }), _jsx("span", {})] })] }) }));
}
/** @deprecated Prefer BudgetBucketsModal */
export { BudgetBucketsModal as BudgetSettingsModal };
