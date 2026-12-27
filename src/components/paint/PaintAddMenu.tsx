import { useEffect, useId, useRef, useState } from "react";

export function PaintAddMenu({
  helpId,
  bulkDisabled,
  onAddRow,
  onAddMultiple,
}: {
  helpId?: string;
  bulkDisabled?: boolean;
  onAddRow: () => void;
  onAddMultiple: () => void;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    function menuItems() {
      return Array.from(
        menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? [],
      );
    }
    menuItems()[0]?.focus();
    function onPointer(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (anchorRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
        return;
      }
      const items = menuItems();
      if (!items.length) return;
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        items[(index + 1) % items.length]?.focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        items[(index <= 0 ? items.length : index) - 1]?.focus();
      } else if (event.key === "Home") {
        event.preventDefault();
        items[0]?.focus();
      } else if (event.key === "End") {
        event.preventDefault();
        items[items.length - 1]?.focus();
      }
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function closeAnd(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <div className="paint-items-add" ref={anchorRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-primary paint-items-add-btn"
        data-help={helpId}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        + Add
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open ? (
        <div
          id={menuId}
          ref={menuRef}
          className="paint-items-menu paint-items-add-menu"
          role="menu"
        >
          <button type="button" role="menuitem" onClick={() => closeAnd(onAddRow)}>
            Add row
          </button>
          <button
            type="button"
            role="menuitem"
            disabled={bulkDisabled}
            onClick={() => closeAnd(onAddMultiple)}
          >
            Add multiple…
          </button>
        </div>
      ) : null}
    </div>
  );
}
