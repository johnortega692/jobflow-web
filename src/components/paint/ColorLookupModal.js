import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import { abbreviateVendorKey } from "../../lib/paintCatalog";
export function ColorLookupModal({ query, matches, onSelect, onClose }) {
    const listRef = useRef(null);
    const filterRef = useRef(null);
    const [filter, setFilter] = useState("");
    const [highlight, setHighlight] = useState(0);
    const filtered = useMemo(() => {
        const words = filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
        if (!words.length)
            return matches;
        return matches.filter((m) => {
            const hay = `${m.display} ${m.vendor} ${abbreviateVendorKey(m.vendor)}`.toLowerCase();
            return words.every((word) => hay.includes(word));
        });
    }, [filter, matches]);
    useEffect(() => {
        setHighlight(0);
    }, [filter, matches]);
    useEffect(() => {
        filterRef.current?.focus();
        filterRef.current?.select();
    }, []);
    useEffect(() => {
        function onKey(e) {
            if (e.key === "Escape") {
                onClose();
                return;
            }
            if (!filtered.length)
                return;
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setHighlight((i) => Math.min(i + 1, filtered.length - 1));
            }
            else if (e.key === "ArrowUp") {
                e.preventDefault();
                setHighlight((i) => Math.max(i - 1, 0));
            }
            else if (e.key === "Enter") {
                e.preventDefault();
                const m = filtered[highlight];
                if (m)
                    onSelect(m.display, m.vendor, m.hex);
            }
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [filtered, highlight, onClose, onSelect]);
    useEffect(() => {
        const el = listRef.current?.children[highlight];
        el?.scrollIntoView({ block: "nearest" });
    }, [highlight]);
    return (_jsx("div", { className: "modal-backdrop", role: "presentation", onClick: onClose, children: _jsxs("div", { className: "modal card stack paint-color-lookup", role: "dialog", "aria-labelledby": "color-lookup-title", onClick: (e) => e.stopPropagation(), children: [_jsx("h3", { id: "color-lookup-title", children: "Select color" }), _jsx("p", { className: "muted small", children: matches.length
                        ? `${matches.length} match${matches.length === 1 ? "" : "es"} for “${query}” — pick the correct color.`
                        : `No matches for “${query}”.` }), matches.length > 0 && (_jsxs("label", { className: "color-lookup-filter", children: ["Filter", _jsx("input", { ref: filterRef, value: filter, onChange: (e) => setFilter(e.target.value), placeholder: "Narrow results\u2026" })] })), filtered.length > 0 ? (_jsx("ul", { ref: listRef, className: "color-lookup-list", role: "listbox", "aria-label": "Color matches", children: filtered.map((m, i) => (_jsx("li", { role: "presentation", children: _jsxs("button", { type: "button", role: "option", "aria-selected": i === highlight, className: `color-lookup-item${i === highlight ? " color-lookup-item-active" : ""}`, onMouseEnter: () => setHighlight(i), onClick: () => onSelect(m.display, m.vendor, m.hex), children: [m.hex ? (_jsx("span", { className: "color-lookup-swatch", style: { background: m.hex }, "aria-hidden": true })) : null, _jsx("span", { className: "color-lookup-item-label", children: m.display }), _jsx("span", { className: "color-lookup-item-vendor", children: abbreviateVendorKey(m.vendor) })] }) }, `${m.vendor}-${m.display}`))) })) : matches.length > 0 ? (_jsx("p", { className: "muted small color-lookup-empty", children: "No results match your filter." })) : (_jsxs("p", { className: "muted small color-lookup-empty", children: ["No matches for that number or name. Try ", _jsx("code", { children: "SW7004" }), ", ", _jsx("code", { children: "RAL 1000" }), ",", " ", _jsx("code", { children: "PMS 185 C" }), ", or part of the color name."] })), _jsx("div", { className: "row-gap", children: _jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" }) })] }) }));
}
