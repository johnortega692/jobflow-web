import { useEffect, type ReactNode } from "react";

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
};

export function HelpSidePanel({ title, onClose, children }: Props) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside className="help-side-panel" aria-label={title}>
      <div className="help-side-panel-head">
        <strong>{title}</strong>
        <button type="button" className="help-side-panel-close" aria-label="Close help" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="help-side-panel-body">{children}</div>
    </aside>
  );
}
