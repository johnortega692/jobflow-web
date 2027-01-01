import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from "react";
import { FieldDesktopIcon, FieldMobileIcon, FieldMoonIcon, FieldSunIcon } from "./FieldViewIcons";
import { userInitials } from "./fieldNavItems";
export function FieldAvatarMenu({ name, role, darkMode, setDarkMode, mobileView, setMobileView, onSignOut, }) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const menuId = useId();
    useEffect(() => {
        if (!open)
            return;
        function onKeyDown(event) {
            if (event.key === "Escape")
                setOpen(false);
        }
        function onPointerDown(event) {
            const target = event.target;
            if (rootRef.current && target && !rootRef.current.contains(target)) {
                setOpen(false);
            }
        }
        document.addEventListener("keydown", onKeyDown);
        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("touchstart", onPointerDown);
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("touchstart", onPointerDown);
        };
    }, [open]);
    const initials = userInitials(name);
    return (_jsxs("div", { className: "field-avatar-menu", ref: rootRef, children: [_jsx("button", { type: "button", className: "field-avatar-btn", "aria-haspopup": "menu", "aria-expanded": open, "aria-controls": menuId, onClick: () => setOpen((value) => !value), children: _jsx("span", { className: "field-avatar-btn-initials", children: initials }) }), open ? (_jsxs("div", { id: menuId, className: "field-avatar-dropdown", role: "menu", children: [_jsxs("div", { className: "field-avatar-dropdown-header", role: "presentation", children: [_jsx("strong", { children: name }), role ? _jsx("span", { children: role }) : null] }), _jsxs("button", { type: "button", role: "menuitem", className: "field-avatar-dropdown-item", onClick: () => setDarkMode(!darkMode), children: [darkMode ? _jsx(FieldSunIcon, {}) : _jsx(FieldMoonIcon, {}), _jsx("span", { children: darkMode ? "Light mode" : "Dark mode" })] }), _jsxs("button", { type: "button", role: "menuitem", className: "field-avatar-dropdown-item", onClick: () => setMobileView(!mobileView), children: [mobileView ? _jsx(FieldDesktopIcon, {}) : _jsx(FieldMobileIcon, {}), _jsx("span", { children: mobileView ? "Desktop view" : "Mobile view" })] }), _jsx("div", { className: "field-avatar-dropdown-divider", role: "separator" }), _jsx("button", { type: "button", role: "menuitem", className: "field-avatar-dropdown-item field-avatar-dropdown-item--danger", onClick: () => {
                            setOpen(false);
                            onSignOut();
                        }, children: "Sign out" })] })) : null] }));
}
