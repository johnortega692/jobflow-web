import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { getHelpPage } from "../../help/registry";
import { HelpPanel, type HelpPanelHandle } from "./HelpPanel";

type HelpFrameContextValue = {
  openId: string | null;
  toggle: (helpId: string) => void;
};

const HelpFrameContext = createContext<HelpFrameContextValue | null>(null);

export function useHelpFrame(): HelpFrameContextValue {
  const value = useContext(HelpFrameContext);
  if (!value) throw new Error("HelpButton must be rendered inside HelpFrame.");
  return value;
}

type Props = {
  helpId: string;
  children: ReactNode;
};

function helpHost(target: EventTarget | null, page: HTMLElement | null): HTMLElement | null {
  if (!(target instanceof Element) || !page) return null;
  const host = target.closest("[data-help]");
  if (!(host instanceof HTMLElement) || !page.contains(host)) return null;
  return host;
}

export function HelpFrame({ helpId, children }: Props) {
  const [open, setOpen] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HelpPanelHandle>(null);
  const page = open ? getHelpPage(helpId) : null;
  const shown = Boolean(page);

  useEffect(() => {
    if (!shown) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shown]);

  function toggle(id: string) {
    if (id !== helpId) return;
    setOpen((current) => !current);
  }

  function onMouseOver(event: MouseEvent<HTMLDivElement>) {
    if (!shown) return;
    const host = helpHost(event.target, pageRef.current);
    const id = host?.dataset.help;
    if (id) panelRef.current?.showItem(id);
  }

  function onMouseOut(event: MouseEvent<HTMLDivElement>) {
    if (!shown) return;
    const host = helpHost(event.target, pageRef.current);
    if (!host) return;
    const related = event.relatedTarget;
    if (related instanceof Node && host.contains(related)) return;
    panelRef.current?.clearItem();
  }

  function onFocus(event: FocusEvent<HTMLDivElement>) {
    if (!shown) return;
    const host = helpHost(event.target, pageRef.current);
    const id = host?.dataset.help;
    if (id) panelRef.current?.showItem(id);
  }

  function onBlur(event: FocusEvent<HTMLDivElement>) {
    if (!shown) return;
    const host = helpHost(event.target, pageRef.current);
    if (!host) return;
    const related = event.relatedTarget;
    if (related instanceof Node && host.contains(related)) return;
    panelRef.current?.clearItem();
  }

  return (
    <HelpFrameContext.Provider value={{ openId: shown ? helpId : null, toggle }}>
      <div className={`help-layout${shown ? " is-open" : ""}`}>
        <div
          className="help-layout-page"
          ref={pageRef}
          onMouseOver={onMouseOver}
          onMouseOut={onMouseOut}
          onFocus={onFocus}
          onBlur={onBlur}
        >
          {children}
        </div>
        {shown && page ? <HelpPanel ref={panelRef} page={page} onClose={() => setOpen(false)} /> : null}
      </div>
    </HelpFrameContext.Provider>
  );
}
