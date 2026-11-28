import { useEffect, useState } from "react";
import type { PaintPackageGap } from "../../lib/paintPackageLink";
import { paintPackageSectionChoiceLabel } from "../../lib/paintPackageLink";
import type { SdsSection } from "../../types/tradeDocuments";

type Props = {
  text: string;
  gaps: PaintPackageGap[];
  sections: SdsSection[];
  disabled?: boolean;
  onLink: (groupKey: string, sectionId: string) => void;
};

export function PaintPackageLinkStatus({ text, gaps, sections, disabled, onLink }: Props) {
  const [open, setOpen] = useState(false);
  const choices = sections.filter((section) => section.product.trim() || section.manufacturer.trim());

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!gaps.length) setOpen(false);
  }, [gaps.length]);

  return (
    <>
      <button
        type="button"
        className="paint-items-status paint-items-status--warn paint-package-link-status"
        onClick={() => setOpen(true)}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
          <path d="M10.3 4.8 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.8a2 2 0 0 0-3.4 0z" />
        </svg>
        {text}
      </button>
      {open ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setOpen(false)}>
          <div
            className="modal card paint-package-link-modal"
            role="dialog"
            aria-labelledby="paint-package-link-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="paint-package-link-modal-head">
              <h3 id="paint-package-link-title">{text}</h3>
              <button type="button" className="help-panel-close" aria-label="Close" onClick={() => setOpen(false)}>
                ×
              </button>
            </header>
            <p className="muted small">
              These schedule names did not match a package product. Pick the product they belong to.
            </p>
            {choices.length ? (
              <ul className="paint-package-link-list">
                {gaps.map((gap) => (
                  <li key={gap.key} className="paint-package-link-row">
                    <span>{gap.label}</span>
                    <select
                      value=""
                      disabled={disabled}
                      aria-label={`Link ${gap.label} to a package product`}
                      onChange={(event) => {
                        const sectionId = event.target.value;
                        if (sectionId) onLink(gap.key, sectionId);
                      }}
                    >
                      <option value="">Link to a package product…</option>
                      {choices.map((section) => (
                        <option key={section.id} value={section.id}>
                          {paintPackageSectionChoiceLabel(section)}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">This package has no products to link.</p>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
