import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useLetterhead } from "../../contexts/LetterheadContext";
import { DesktopNavTabs } from "../../components/field/DesktopNavTabs";
import { FieldAvatarMenu } from "../../components/field/FieldAvatarMenu";
import { MobileTabBar } from "../../components/field/MobileTabBar";
import { buildFieldPaintRow, buildFieldWcRows, loadAllProjectsForField, loadFieldViewCompanyName, } from "../../lib/fieldTrackerProject";
import { resolveDisplayCompanyName } from "../../lib/displayCompanyName";
import { applyFieldViewHandoffFromHash, clearFieldViewHandoffFromUrl, clearLegacyFieldViewHandoffHash, FIELD_VIEW_SESSION_EXPIRED_MESSAGE, hasFieldViewHandoffHash, loadFieldViewSession, loginFieldViewWithPin, logoutFieldView, verifyFieldViewDeviceCode, noteFieldViewSessionFailure, subscribeFieldViewReauth, validateFieldViewSession, } from "../../lib/fieldViewAuth";
import { readFieldDarkMode, readFieldMobileView, writeFieldDarkMode, writeFieldMobileView, } from "../../lib/fieldViewPrefs";
import { FIELD_COMPACT_MAX_WIDTH, useMediaQuery } from "../../lib/useMediaQuery";
import "../../field-dashboard.css";
const FieldDashboardContext = createContext(null);
export function useFieldDashboard() {
    const ctx = useContext(FieldDashboardContext);
    if (!ctx)
        throw new Error("useFieldDashboard must be used within FieldDashboardLayout");
    return ctx;
}
function FieldViewPinLogin({ companyName, onLogin, darkMode, setDarkMode, notice, }) {
    const [pin, setPin] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [challengeId, setChallengeId] = useState(null);
    const [maskedEmail, setMaskedEmail] = useState("");
    const [code, setCode] = useState("");
    const [trustDevice, setTrustDevice] = useState(true);
    const [resendIn, setResendIn] = useState(0);
    useEffect(() => {
        if (!challengeId || resendIn <= 0)
            return;
        const timer = window.setTimeout(() => setResendIn((seconds) => Math.max(0, seconds - 1)), 1000);
        return () => window.clearTimeout(timer);
    }, [challengeId, resendIn]);
    async function submit(e) {
        e.preventDefault();
        const clean = pin.trim();
        if (!clean)
            return;
        setBusy(true);
        setError(null);
        try {
            const result = await loginFieldViewWithPin(clean);
            if ("kind" in result && result.kind === "admin") {
                setError(result.error);
                return;
            }
            if ("kind" in result && result.kind === "code") {
                setChallengeId(result.challengeId);
                setMaskedEmail(result.maskedEmail);
                setCode("");
                setTrustDevice(true);
                setResendIn(60);
                setError(null);
                return;
            }
            setPin("");
            onLogin(result);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Login failed");
        }
        finally {
            setBusy(false);
        }
    }
    async function verify() {
        if (!challengeId || code.length !== 6) {
            setError("That code is wrong or no longer valid.");
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const session = await verifyFieldViewDeviceCode({ challengeId, code, trust: trustDevice });
            onLogin(session);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "That code is wrong or no longer valid.");
            setCode("");
        }
        finally {
            setBusy(false);
        }
    }
    async function resend() {
        if (resendIn > 0 || busy)
            return;
        setBusy(true);
        setError(null);
        try {
            const result = await loginFieldViewWithPin(pin.trim());
            if ("kind" in result && result.kind === "code") {
                setChallengeId(result.challengeId);
                setMaskedEmail(result.maskedEmail);
                setCode("");
                setResendIn(60);
                return;
            }
            if ("kind" in result && result.kind === "admin") {
                setChallengeId(null);
                setError(result.error);
                return;
            }
            onLogin(result);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "That code is wrong or no longer valid.");
        }
        finally {
            setBusy(false);
        }
    }
    if (challengeId) {
        return (_jsx("div", { className: `field-dashboard${darkMode ? " field-dashboard--dark" : ""}`, children: _jsx("div", { className: "field-login-shell", children: _jsxs("div", { className: "field-login-card", children: [_jsx("div", { className: "company-name", children: companyName }), _jsx("h1", { children: "Check your email" }), _jsxs("p", { children: ["We sent a 6-digit code to ", maskedEmail] }), _jsx("input", { className: "field-login-code", inputMode: "numeric", autoComplete: "one-time-code", "aria-label": "6-digit code", maxLength: 6, value: code, disabled: busy, onChange: (event) => {
                                setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                                setError(null);
                            } }), error && _jsx("p", { className: "field-login-error", children: error }), _jsxs("label", { className: "field-login-trust", children: [_jsx("input", { type: "checkbox", checked: trustDevice, onChange: (event) => setTrustDevice(event.target.checked), disabled: busy }), _jsx("span", { children: "Trust this device for 90 days" })] }), _jsx("button", { type: "button", className: "nav-button active field-login-button", onClick: () => void verify(), disabled: busy || code.length !== 6, children: busy ? "Verifying…" : "Verify" }), _jsx("button", { type: "button", className: "field-login-resend", onClick: () => void resend(), disabled: busy || resendIn > 0, children: resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code" }), _jsx("button", { type: "button", className: "nav-button nav-button-toggle", onClick: () => setDarkMode(!darkMode), children: darkMode ? "Light mode" : "Dark mode" })] }) }) }));
    }
    return (_jsx("div", { className: `field-dashboard${darkMode ? " field-dashboard--dark" : ""}`, children: _jsx("div", { className: "field-login-shell", children: _jsxs("form", { className: "field-login-card", onSubmit: (e) => void submit(e), children: [_jsx("div", { className: "company-name", children: companyName }), _jsx("h1", { children: "Field View" }), _jsx("p", { children: "Enter your Field Tools PIN to continue." }), notice ? _jsx("div", { className: "banner banner-warn", children: notice }) : null, _jsx("input", { type: "password", inputMode: "numeric", autoComplete: "one-time-code", value: pin, onChange: (e) => setPin(e.target.value), placeholder: "PIN", className: "field-login-input", autoFocus: true }), error && _jsx("div", { className: "banner banner-error", children: error }), error === "Ask your admin to approve this device" && (_jsx("button", { type: "button", className: "nav-button active field-login-button", onClick: () => void submit({ preventDefault() { } }), disabled: busy || !pin.trim(), children: busy ? "Checking…" : "Check again" })), _jsx("button", { type: "submit", className: "nav-button active field-login-button", disabled: busy || !pin.trim(), children: busy ? "Signing in..." : "Sign in" }), _jsx("button", { type: "button", className: "nav-button nav-button-toggle", onClick: () => setDarkMode(!darkMode), children: darkMode ? "Light mode" : "Dark mode" })] }) }) }));
}
export function FieldDashboardLayout() {
    const { user, signOut } = useAuth();
    const { branding, profile } = useLetterhead();
    const location = useLocation();
    const [fieldSession, setFieldSession] = useState(() => {
        clearLegacyFieldViewHandoffHash();
        return hasFieldViewHandoffHash() ? null : loadFieldViewSession();
    });
    const [handoffBusy, setHandoffBusy] = useState(() => hasFieldViewHandoffHash());
    const [pinNotice, setPinNotice] = useState(null);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [toastMsg, setToastMsg] = useState(null);
    const [publicCompanyName, setPublicCompanyName] = useState("");
    const [mobileViewPref, setMobileViewState] = useState(readFieldMobileView);
    const [darkMode, setDarkModeState] = useState(readFieldDarkMode);
    const narrowViewport = useMediaQuery(`(max-width: ${FIELD_COMPACT_MAX_WIDTH}px)`);
    const isMobileNav = useMediaQuery("(max-width: 767px)");
    const mobileView = mobileViewPref || narrowViewport;
    const setMobileView = useCallback((value) => {
        setMobileViewState(value);
        writeFieldMobileView(value);
    }, []);
    const setDarkMode = useCallback((value) => {
        setDarkModeState(value);
        writeFieldDarkMode(value);
    }, []);
    const reload = useCallback(async () => {
        if (!user && !fieldSession) {
            setLoading(false);
            setProjects([]);
            return;
        }
        setLoading(true);
        setError(null);
        const result = await loadAllProjectsForField();
        setLoading(false);
        if (result.error) {
            if (!user && noteFieldViewSessionFailure(result.error)) {
                setProjects([]);
                return;
            }
            setError(result.error);
            setProjects([]);
            return;
        }
        setProjects(result.projects);
    }, [fieldSession, user]);
    useEffect(() => {
        void reload();
    }, [reload]);
    useEffect(() => {
        return subscribeFieldViewReauth((message) => {
            setFieldSession(null);
            setPinNotice(message || FIELD_VIEW_SESSION_EXPIRED_MESSAGE);
            setError(null);
            setProjects([]);
            setLoading(false);
        });
    }, []);
    useEffect(() => {
        if (user || !fieldSession)
            return;
        let checking = false;
        const checkSession = () => {
            if (document.visibilityState !== "visible")
                return;
            if (checking)
                return;
            checking = true;
            void validateFieldViewSession(loadFieldViewSession()).finally(() => {
                checking = false;
            });
        };
        document.addEventListener("visibilitychange", checkSession);
        window.addEventListener("pageshow", checkSession);
        return () => {
            document.removeEventListener("visibilitychange", checkSession);
            window.removeEventListener("pageshow", checkSession);
        };
    }, [fieldSession, user]);
    useEffect(() => {
        if (user || !fieldSession)
            return;
        void loadFieldViewCompanyName().then(setPublicCompanyName);
    }, [fieldSession, user]);
    const toast = useCallback((msg) => {
        setToastMsg(msg);
        window.setTimeout(() => setToastMsg(null), 3000);
    }, []);
    const paintRows = useMemo(() => projects.map(buildFieldPaintRow), [projects]);
    const wcRows = useMemo(() => projects.flatMap((p) => buildFieldWcRows(p)), [projects]);
    const companyName = user
        ? resolveDisplayCompanyName(branding.companyName.trim() || "Ironwood Commercial Builders")
        : resolveDisplayCompanyName(publicCompanyName.trim() || "Ironwood Commercial Builders");
    const pageTitle = location.pathname.includes("/paint")
        ? "Paint Dashboard"
        : location.pathname.includes("/calendar")
            ? "Installation Calendar"
            : location.pathname.includes("/workload")
                ? "Company Workload"
                : location.pathname.includes("/manpower")
                    ? "Labor Projection"
                    : location.pathname.includes("/changes")
                        ? "COs"
                        : "Wallcovering Dashboard";
    useEffect(() => {
        document.title = `${pageTitle} · Field View`;
        let link = document.querySelector("link[rel='icon']");
        if (!link) {
            link = document.createElement("link");
            link.rel = "icon";
            link.type = "image/svg+xml";
            document.head.appendChild(link);
        }
        link.href = "/field-favicon.svg";
        return () => {
            document.title = "JobFlow";
            link.href = "/favicon.svg";
        };
    }, [pageTitle]);
    useEffect(() => {
        if (!user)
            return;
        if (hasFieldViewHandoffHash() || handoffBusy)
            return;
        // Office login supersedes PIN session — drop local field token quietly.
        void logoutFieldView(loadFieldViewSession()).finally(() => setFieldSession(null));
    }, [user, handoffBusy]);
    useEffect(() => {
        if (!fieldSession)
            return;
        clearFieldViewHandoffFromUrl();
    }, [fieldSession]);
    useEffect(() => {
        if (fieldSession || !handoffBusy)
            return;
        let cancelled = false;
        void applyFieldViewHandoffFromHash().then((session) => {
            if (cancelled)
                return;
            if (session)
                setFieldSession(session);
            setHandoffBusy(false);
        });
        return () => {
            cancelled = true;
        };
    }, [fieldSession, handoffBusy]);
    if (handoffBusy) {
        return (_jsx("div", { className: `field-dashboard${darkMode ? " field-dashboard--dark" : ""}`, children: _jsx("div", { className: "field-login-shell", children: _jsxs("div", { className: "field-login-card", children: [_jsx("div", { className: "company-name", children: companyName }), _jsx("h1", { children: "Field View" }), _jsx("p", { children: "Signing you in from Field Tools\u2026" })] }) }) }));
    }
    if (!user && !fieldSession) {
        return (_jsx(FieldViewPinLogin, { companyName: companyName, notice: pinNotice, onLogin: (session) => {
                setPinNotice(null);
                setFieldSession(session);
            }, darkMode: darkMode, setDarkMode: setDarkMode }));
    }
    function handleSignOut() {
        if (user) {
            void signOut();
            return;
        }
        if (fieldSession) {
            void logoutFieldView(fieldSession).finally(() => setFieldSession(null));
        }
    }
    const avatarName = user
        ? profile.name.trim() || user.email?.trim() || "User"
        : fieldSession?.name.trim() || "Field user";
    const avatarRole = user ? profile.title.trim() : fieldSession?.role.trim() || "";
    return (_jsx(FieldDashboardContext.Provider, { value: {
            projects,
            paintRows,
            wcRows,
            loading,
            error,
            reload,
            toast,
            mobileView,
            setMobileView,
            darkMode,
            setDarkMode,
        }, children: _jsxs("div", { className: [
                "field-dashboard",
                darkMode ? "field-dashboard--dark" : "",
                mobileView ? "field-dashboard--mobile" : "",
                isMobileNav ? "field-dashboard--bottom-nav" : "",
            ]
                .filter(Boolean)
                .join(" "), children: [_jsx("div", { className: `field-toast${toastMsg ? " show" : ""}`, children: toastMsg ?? "" }), _jsxs("header", { className: "header", children: [_jsxs("div", { className: "title-block", children: [!isMobileNav ? _jsx("div", { className: "company-name", children: companyName }) : null, _jsx("div", { className: "title", children: _jsx("span", { children: pageTitle }) })] }), !isMobileNav ? _jsx(DesktopNavTabs, {}) : null, _jsx(FieldAvatarMenu, { name: avatarName, role: avatarRole, darkMode: darkMode, setDarkMode: setDarkMode, mobileView: mobileView, setMobileView: setMobileView, onSignOut: handleSignOut })] }), error && _jsx("div", { className: "banner banner-error", children: error }), _jsx(Outlet, {}), isMobileNav ? _jsx(MobileTabBar, {}) : null] }) }));
}
export function FieldToolbar({ search, onSearchChange, pm, onPmChange, status, onStatusChange, pmOptions, statusOptions, searchPlaceholder, }) {
    return (_jsxs("div", { className: "toolbar", children: [_jsxs("div", { className: "search-wrap", children: [_jsx("input", { type: "search", value: search, placeholder: searchPlaceholder, onChange: (e) => onSearchChange(e.target.value) }), search && (_jsx("button", { type: "button", className: "clear-btn", onClick: () => onSearchChange(""), "aria-label": "Clear", children: "\u2715" }))] }), _jsxs("select", { className: "filter-select", value: pm, onChange: (e) => onPmChange(e.target.value), children: [_jsx("option", { value: "", children: "All PMs" }), pmOptions.map((name) => (_jsx("option", { value: name, children: name }, name)))] }), _jsxs("select", { className: "filter-select", value: status, onChange: (e) => onStatusChange(e.target.value), children: [_jsx("option", { value: "", children: "All Statuses" }), statusOptions.map((opt) => (_jsx("option", { value: opt.value, children: opt.label }, opt.value)))] })] }));
}
export function FieldStatusPill({ label, className }) {
    return _jsx("span", { className: `pill ${className}`, children: label });
}
export function FieldLoadingPanel({ message }) {
    return (_jsxs("div", { className: "loading-panel", children: [_jsx("div", { className: "spinner" }), message] }));
}
export function FieldEmptyPanel() {
    return _jsx("div", { className: "loading-panel", children: "No results found." });
}
export function useDebouncedValue(value, ms = 280) {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const t = window.setTimeout(() => setDebounced(value), ms);
        return () => window.clearTimeout(t);
    }, [value, ms]);
    return debounced;
}
