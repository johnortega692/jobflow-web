import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export function UserHeaderIdentity({ profile, email, className }) {
    const name = profile.name.trim() || email?.trim() || "";
    const title = profile.title.trim();
    if (!name && !title)
        return null;
    return (_jsxs("div", { className: `user-header-identity${className ? ` ${className}` : ""}`, title: email ?? undefined, children: [name ? _jsx("span", { className: "user-header-identity-line", children: name }) : null, title ? _jsx("span", { className: "user-header-identity-line user-header-identity-line--muted", children: title }) : null] }));
}
