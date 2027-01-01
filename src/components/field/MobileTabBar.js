import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { NavLink } from "react-router-dom";
import { FIELD_NAV_ITEMS } from "./fieldNavItems";
export function MobileTabBar() {
    return (_jsx("nav", { className: "field-mobile-tab-bar", "aria-label": "Field view sections", children: FIELD_NAV_ITEMS.map((item) => (_jsxs(NavLink, { to: item.to, className: ({ isActive }) => `field-mobile-tab${isActive ? " active" : ""}`, children: [item.icon, _jsx("span", { className: "field-mobile-tab-label", children: item.shortLabel })] }, item.id))) }));
}
