import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useContext, useEffect, useRef, useState, } from "react";
import { getHelpPage } from "../../help/registry";
import { HelpPanel } from "./HelpPanel";
const HelpFrameContext = createContext(null);
export function useHelpFrame() {
    const value = useContext(HelpFrameContext);
    if (!value)
        throw new Error("HelpButton must be rendered inside HelpFrame.");
    return value;
}
function helpHost(target, page) {
    if (!(target instanceof Element) || !page)
        return null;
    const host = target.closest("[data-help]");
    if (!(host instanceof HTMLElement) || !page.contains(host))
        return null;
    return host;
}
export function HelpFrame({ helpId, children }) {
    const [open, setOpen] = useState(false);
    const pageRef = useRef(null);
    const panelRef = useRef(null);
    const page = open ? getHelpPage(helpId) : null;
    const shown = Boolean(page);
    useEffect(() => {
        if (!shown)
            return;
        function onKey(event) {
            if (event.key === "Escape")
                setOpen(false);
        }
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [shown]);
    function toggle(id) {
        if (id !== helpId)
            return;
        setOpen((current) => !current);
    }
    function onMouseOver(event) {
        if (!shown)
            return;
        const host = helpHost(event.target, pageRef.current);
        const id = host?.dataset.help;
        if (id)
            panelRef.current?.showItem(id);
    }
    function onMouseOut(event) {
        if (!shown)
            return;
        const host = helpHost(event.target, pageRef.current);
        if (!host)
            return;
        const related = event.relatedTarget;
        if (related instanceof Node && host.contains(related))
            return;
        panelRef.current?.clearItem();
    }
    function onFocus(event) {
        if (!shown)
            return;
        const host = helpHost(event.target, pageRef.current);
        const id = host?.dataset.help;
        if (id)
            panelRef.current?.showItem(id);
    }
    function onBlur(event) {
        if (!shown)
            return;
        const host = helpHost(event.target, pageRef.current);
        if (!host)
            return;
        const related = event.relatedTarget;
        if (related instanceof Node && host.contains(related))
            return;
        panelRef.current?.clearItem();
    }
    return (_jsx(HelpFrameContext.Provider, { value: { openId: shown ? helpId : null, toggle }, children: _jsxs("div", { className: `help-layout${shown ? " is-open" : ""}`, children: [_jsx("div", { className: "help-layout-page", ref: pageRef, onMouseOver: onMouseOver, onMouseOut: onMouseOut, onFocus: onFocus, onBlur: onBlur, children: children }), shown && page ? _jsx(HelpPanel, { ref: panelRef, page: page, onClose: () => setOpen(false) }) : null] }) }));
}
