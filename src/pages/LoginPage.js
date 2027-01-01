import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { isSupabaseConfigured } from "../lib/supabase";
export function LoginPage() {
    const { signIn, signOut, user, loading, roleLoading, isApproved } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    useEffect(() => {
        if (loading || roleLoading || !user || isApproved)
            return;
        setError("This account is not an office login. Ask an administrator to create one.");
        void signOut();
    }, [loading, roleLoading, user, isApproved, signOut]);
    if (!loading && !roleLoading && user && isApproved) {
        return _jsx(Navigate, { to: "/projects", replace: true });
    }
    async function onSubmit(e) {
        e.preventDefault();
        setError(null);
        setBusy(true);
        const err = await signIn(email.trim(), password);
        setBusy(false);
        if (err) {
            setError(err);
            return;
        }
        navigate("/projects", { replace: true });
    }
    return (_jsx("div", { className: "center-screen", children: _jsxs("div", { className: "auth-card", children: [_jsx("h1", { children: "JobFlow" }), !isSupabaseConfigured && (_jsxs("div", { className: "banner banner-warn", children: ["Copy ", _jsx("code", { children: ".env.example" }), " to ", _jsx("code", { children: ".env.local" }), " and add your Supabase URL and anon key, then restart ", _jsx("code", { children: "npm run dev" }), "."] })), _jsxs("form", { className: "stack", onSubmit: onSubmit, children: [_jsxs("label", { children: ["Email", _jsx("input", { type: "email", value: email, onChange: (e) => setEmail(e.target.value), required: true, autoComplete: "email" })] }), _jsxs("label", { children: ["Password", _jsxs("span", { className: "password-field", children: [_jsx("input", { type: showPassword ? "text" : "password", value: password, onChange: (e) => setPassword(e.target.value), required: true, minLength: 6, autoComplete: "current-password" }), _jsx("button", { type: "button", className: "password-toggle", onClick: () => setShowPassword((open) => !open), "aria-label": showPassword ? "Hide password" : "Show password", "aria-pressed": showPassword, title: showPassword ? "Hide password" : "Show password", children: showPassword ? _jsx(PasswordHideIcon, {}) : _jsx(PasswordShowIcon, {}) })] })] }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: busy, children: busy ? "Please wait…" : "Sign in" })] })] }) }));
}
function PasswordShowIcon() {
    return (_jsxs("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "aria-hidden": true, children: [_jsx("path", { strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round", d: "M2.2 12s3.6-7 9.8-7 9.8 7 9.8 7-3.6 7-9.8 7-9.8-7-9.8-7z" }), _jsx("circle", { cx: "12", cy: "12", r: "3", strokeWidth: "1.75" })] }));
}
function PasswordHideIcon() {
    return (_jsx("svg", { viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "aria-hidden": true, children: _jsx("path", { strokeWidth: "1.75", strokeLinecap: "round", strokeLinejoin: "round", d: "M3 3l18 18M10.6 10.6A3 3 0 0 0 13.4 13.4M9.9 5.1A10.8 10.8 0 0 1 12 5c6.2 0 9.8 7 9.8 7a16.7 16.7 0 0 1-3.3 3.8M6.1 6.1C3.9 7.6 2.2 12 2.2 12s3.6 7 9.8 7c1.5 0 2.9-.3 4.1-.9" }) }));
}
