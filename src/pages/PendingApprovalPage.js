import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
export function PendingApprovalPage() {
    const { user, signOut, refreshProfile, roleLoading } = useAuth();
    const [checking, setChecking] = useState(false);
    async function checkAgain() {
        setChecking(true);
        await refreshProfile();
        setChecking(false);
    }
    return (_jsx("div", { className: "center-screen", children: _jsxs("div", { className: "auth-card", children: [_jsx("h1", { children: "Awaiting approval" }), _jsxs("p", { className: "muted", children: ["Your JobFlow account", user?.email ? ` (${user.email})` : "", " was created successfully, but an administrator must approve it before you can access projects and office tools."] }), _jsx("p", { className: "muted", children: "You will be able to sign in once approval is complete. Field view remains available without login." }), _jsxs("div", { className: "stack", style: { marginTop: 16 }, children: [_jsx("button", { type: "button", className: "btn btn-primary", disabled: checking || roleLoading, onClick: () => void checkAgain(), children: checking || roleLoading ? "Checking…" : "Check again" }), _jsx("button", { type: "button", className: "btn btn-secondary", onClick: () => void signOut(), children: "Sign out" }), _jsx(Link, { to: "/field", target: "_blank", rel: "noopener noreferrer", className: "link-btn", children: "Open Field view" })] })] }) }));
}
