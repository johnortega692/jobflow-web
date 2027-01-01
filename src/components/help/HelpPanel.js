import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
function itemElement(body, id) {
    return body.querySelector(`[data-help-item="${CSS.escape(id)}"]`);
}
function sectionElement(body, heading) {
    return body.querySelector(`[data-help-section="${CSS.escape(heading)}"]`);
}
export const HelpPanel = forwardRef(function HelpPanel({ page, onClose }, ref) {
    const bodyRef = useRef(null);
    const linkedIdRef = useRef(null);
    const chipLockRef = useRef(false);
    const [linkedId, setLinkedId] = useState(null);
    const [activeHeading, setActiveHeading] = useState(page.sections[0]?.heading ?? "");
    useImperativeHandle(ref, () => ({
        showItem(id) {
            const body = bodyRef.current;
            if (!body)
                return;
            const item = itemElement(body, id);
            if (!item)
                return;
            const changed = linkedIdRef.current !== id;
            linkedIdRef.current = id;
            if (changed)
                setLinkedId(id);
            if (!changed)
                return;
            const bodyRect = body.getBoundingClientRect();
            const itemRect = item.getBoundingClientRect();
            const above = itemRect.top < bodyRect.top;
            const below = itemRect.bottom > bodyRect.bottom;
            if (!above && !below)
                return;
            const delta = above ? itemRect.top - bodyRect.top : itemRect.bottom - bodyRect.bottom;
            body.scrollTo({ top: body.scrollTop + delta, behavior: "smooth" });
        },
        clearItem() {
            if (linkedIdRef.current === null)
                return;
            linkedIdRef.current = null;
            setLinkedId(null);
        },
    }), []);
    useEffect(() => {
        const body = bodyRef.current;
        if (!body)
            return;
        function onScroll() {
            if (chipLockRef.current || !body)
                return;
            const bodyTop = body.getBoundingClientRect().top;
            let current = page.sections[0]?.heading ?? "";
            for (const section of page.sections) {
                const el = sectionElement(body, section.heading);
                if (el && el.getBoundingClientRect().top <= bodyTop + 24)
                    current = section.heading;
            }
            setActiveHeading(current);
        }
        body.addEventListener("scroll", onScroll, { passive: true });
        return () => body.removeEventListener("scroll", onScroll);
    }, [page]);
    function scrollToSection(heading) {
        const body = bodyRef.current;
        const section = body ? sectionElement(body, heading) : null;
        setActiveHeading(heading);
        if (!body || !section)
            return;
        chipLockRef.current = true;
        const delta = section.getBoundingClientRect().top - body.getBoundingClientRect().top;
        body.scrollTo({ top: body.scrollTop + delta, behavior: "smooth" });
        window.setTimeout(() => {
            chipLockRef.current = false;
        }, 500);
    }
    return (_jsxs("aside", { className: "help-panel", "aria-label": page.title, children: [_jsxs("div", { className: "help-panel-header", children: [_jsx("strong", { children: page.title }), _jsx("button", { type: "button", className: "help-panel-close", "aria-label": "Close help", onClick: onClose, children: "\u00D7" })] }), _jsx("p", { className: "help-panel-summary", children: page.summary }), _jsx("div", { className: "help-panel-chips", role: "group", "aria-label": "Help sections", children: page.sections.map((section) => (_jsx("button", { type: "button", className: `help-panel-chip${activeHeading === section.heading ? " is-active" : ""}`, "aria-current": activeHeading === section.heading ? "true" : undefined, onClick: () => scrollToSection(section.heading), children: section.heading }, section.heading))) }), _jsxs("div", { className: "help-panel-body", ref: bodyRef, children: [page.sections.map((section) => (_jsxs("section", { className: "help-panel-section", children: [_jsx("h3", { "data-help-section": section.heading, children: section.heading }), _jsx("ul", { children: section.items.map((item) => (_jsxs("li", { "data-help-item": item.id, className: linkedId === item.id ? "is-linked" : undefined, children: [_jsxs("strong", { children: [item.term, "."] }), " ", item.text] }, item.id))) })] }, section.heading))), page.callout ? (_jsxs("div", { className: "help-panel-callout", children: [_jsx("strong", { children: page.callout.label }), _jsx("p", { children: page.callout.text })] })) : null] })] }));
});
