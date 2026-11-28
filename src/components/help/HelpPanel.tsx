import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { HelpPage } from "../../help/types";

export type HelpPanelHandle = {
  showItem: (id: string) => void;
  clearItem: () => void;
};

type Props = {
  page: HelpPage;
  onClose: () => void;
};

function itemElement(body: HTMLElement, id: string): HTMLElement | null {
  return body.querySelector<HTMLElement>(`[data-help-item="${CSS.escape(id)}"]`);
}

function sectionElement(body: HTMLElement, heading: string): HTMLElement | null {
  return body.querySelector<HTMLElement>(`[data-help-section="${CSS.escape(heading)}"]`);
}

export const HelpPanel = forwardRef<HelpPanelHandle, Props>(function HelpPanel({ page, onClose }, ref) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const linkedIdRef = useRef<string | null>(null);
  const chipLockRef = useRef(false);
  const [linkedId, setLinkedId] = useState<string | null>(null);
  const [activeHeading, setActiveHeading] = useState(page.sections[0]?.heading ?? "");

  useImperativeHandle(ref, () => ({
    showItem(id: string) {
      const body = bodyRef.current;
      if (!body) return;
      const item = itemElement(body, id);
      if (!item) return;
      const changed = linkedIdRef.current !== id;
      linkedIdRef.current = id;
      if (changed) setLinkedId(id);
      if (!changed) return;
      const bodyRect = body.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const above = itemRect.top < bodyRect.top;
      const below = itemRect.bottom > bodyRect.bottom;
      if (!above && !below) return;
      const delta = above ? itemRect.top - bodyRect.top : itemRect.bottom - bodyRect.bottom;
      body.scrollTo({ top: body.scrollTop + delta, behavior: "smooth" });
    },
    clearItem() {
      if (linkedIdRef.current === null) return;
      linkedIdRef.current = null;
      setLinkedId(null);
    },
  }), []);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    function onScroll() {
      if (chipLockRef.current || !body) return;
      const bodyTop = body.getBoundingClientRect().top;
      let current = page.sections[0]?.heading ?? "";
      for (const section of page.sections) {
        const el = sectionElement(body, section.heading);
        if (el && el.getBoundingClientRect().top <= bodyTop + 24) current = section.heading;
      }
      setActiveHeading(current);
    }
    body.addEventListener("scroll", onScroll, { passive: true });
    return () => body.removeEventListener("scroll", onScroll);
  }, [page]);

  function scrollToSection(heading: string) {
    const body = bodyRef.current;
    const section = body ? sectionElement(body, heading) : null;
    setActiveHeading(heading);
    if (!body || !section) return;
    chipLockRef.current = true;
    const delta = section.getBoundingClientRect().top - body.getBoundingClientRect().top;
    body.scrollTo({ top: body.scrollTop + delta, behavior: "smooth" });
    window.setTimeout(() => {
      chipLockRef.current = false;
    }, 500);
  }

  return (
    <aside className="help-panel" aria-label={page.title}>
      <div className="help-panel-header">
        <strong>{page.title}</strong>
        <button type="button" className="help-panel-close" aria-label="Close help" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="help-panel-summary">{page.summary}</p>
      <div className="help-panel-chips" role="group" aria-label="Help sections">
        {page.sections.map((section) => (
          <button
            key={section.heading}
            type="button"
            className={`help-panel-chip${activeHeading === section.heading ? " is-active" : ""}`}
            aria-current={activeHeading === section.heading ? "true" : undefined}
            onClick={() => scrollToSection(section.heading)}
          >
            {section.heading}
          </button>
        ))}
      </div>
      <div className="help-panel-body" ref={bodyRef}>
        {page.sections.map((section) => (
          <section key={section.heading} className="help-panel-section">
            <h3 data-help-section={section.heading}>{section.heading}</h3>
            <ul>
              {section.items.map((item) => (
                <li
                  key={item.id}
                  data-help-item={item.id}
                  className={linkedId === item.id ? "is-linked" : undefined}
                >
                  <strong>{item.term}.</strong> {item.text}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {page.callout ? (
          <div className="help-panel-callout">
            <strong>{page.callout.label}</strong>
            <p>{page.callout.text}</p>
          </div>
        ) : null}
      </div>
    </aside>
  );
});
