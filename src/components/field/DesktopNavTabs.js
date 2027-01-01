import { jsx as _jsx } from "react/jsx-runtime";
import { NavLink } from "react-router-dom";
import { FIELD_NAV_ITEMS } from "./fieldNavItems";
export function DesktopNavTabs() {
    return (_jsx("nav", { className: "field-desktop-nav", "aria-label": "Field view sections", children: FIELD_NAV_ITEMS.map((item) => (_jsx(NavLink, { to: item.to, className: ({ isActive }) => `field-desktop-nav-link${isActive ? " active" : ""}`, children: item.label }, item.id))) }));
}
