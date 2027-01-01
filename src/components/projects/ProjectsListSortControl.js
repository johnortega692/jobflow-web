import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useRef, useState } from "react";
import { PROJECTS_LIST_SORT_GROUPS, projectsListSortLabel, } from "../../lib/projectListSummary";
export function ProjectsListSortControl({ sort, dir, onSelect, onToggleDir }) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const triggerRef = useRef(null);
    const itemRefs = useRef([]);
    const menuId = useId();
    const label = projectsListSortLabel(sort);
    useEffect(() => {
        if (!open)
            return;
        const flat = PROJECTS_LIST_SORT_GROUPS.flatMap((group) => group.options);
        const activeIndex = Math.max(0, flat.findIndex((option) => option.id === sort));
        itemRefs.current[activeIndex]?.focus();
        function onPointerDown(event) {
            if (!rootRef.current?.contains(event.target))
                setOpen(false);
        }
        function onKeyDown(event) {
            if (event.key !== "Escape")
                return;
            setOpen(false);
            triggerRef.current?.focus();
        }
        document.addEventListener("mousedown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("mousedown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [open, sort]);
    function onMenuKeyDown(event) {
        const buttons = itemRefs.current.filter((button) => button != null);
        const index = buttons.findIndex((button) => button === document.activeElement);
        if (event.key === "ArrowDown") {
            event.preventDefault();
            buttons[(index + 1) % buttons.length]?.focus();
        }
        else if (event.key === "ArrowUp") {
            event.preventDefault();
            buttons[(index - 1 + buttons.length) % buttons.length]?.focus();
        }
        else if (event.key === "Home") {
            event.preventDefault();
            buttons[0]?.focus();
        }
        else if (event.key === "End") {
            event.preventDefault();
            buttons[buttons.length - 1]?.focus();
        }
    }
    let itemIndex = 0;
    return (_jsxs("div", { className: "projects-sort-split", ref: rootRef, children: [_jsxs("button", { ref: triggerRef, type: "button", className: "projects-sort-split-main", "aria-haspopup": "menu", "aria-expanded": open, "aria-controls": menuId, onClick: () => setOpen((value) => !value), children: [_jsx("span", { className: "projects-sort-split-kicker", children: "Sort" }), _jsx("span", { children: label }), _jsx("svg", { className: "projects-sort-chevron", viewBox: "0 0 12 12", "aria-hidden": "true", children: _jsx("path", { d: "M2.5 4.5 6 8l3.5-3.5", fill: "none", stroke: "currentColor", strokeWidth: "1.5", strokeLinecap: "round", strokeLinejoin: "round" }) })] }), _jsx("button", { type: "button", className: "projects-sort-split-dir", title: "Reverse order", "aria-label": "Reverse order", onClick: onToggleDir, children: dir === "asc" ? "↑" : "↓" }), open && (_jsx("div", { id: menuId, className: "projects-sort-menu", role: "menu", "aria-label": "Sort projects", onKeyDown: onMenuKeyDown, children: PROJECTS_LIST_SORT_GROUPS.map((group) => (_jsxs("div", { role: "group", "aria-label": group.label, children: [_jsx("div", { className: "projects-sort-menu-heading", children: group.label }), group.options.map((option) => {
                            const index = itemIndex;
                            itemIndex += 1;
                            const active = option.id === sort;
                            return (_jsxs("button", { ref: (node) => {
                                    itemRefs.current[index] = node;
                                }, type: "button", role: "menuitemradio", "aria-checked": active, className: `projects-sort-menu-item${active ? " projects-sort-menu-item--active" : ""}`, onClick: () => {
                                    onSelect(option.id);
                                    setOpen(false);
                                    triggerRef.current?.focus();
                                }, children: [_jsx("span", { className: "projects-sort-menu-check", "aria-hidden": "true", children: active ? "✓" : "" }), _jsx("span", { children: option.label }), _jsx("span", { className: "projects-sort-menu-hint", children: option.hint })] }, option.id));
                        })] }, group.label))) }))] }));
}
