import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

function MenuIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function MeetingIcon() {
  return (
    <MenuIcon>
      <path d="M8 7V3" />
      <path d="M16 7V3" />
      <rect width="18" height="18" x="3" y="4" rx="2" />
      <path d="M3 11h18" />
    </MenuIcon>
  );
}

function InvoiceIcon() {
  return (
    <MenuIcon>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8" />
      <path d="M8 17h5" />
    </MenuIcon>
  );
}

function ImagePdfIcon() {
  return (
    <MenuIcon>
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </MenuIcon>
  );
}

function toolsRouteActive(pathname: string): boolean {
  return (
    pathname === "/meetings" ||
    pathname.startsWith("/meetings/") ||
    pathname === "/read-invoice" ||
    pathname.startsWith("/read-invoice/") ||
    pathname === "/images-to-pdf"
  );
}

export function ToolsNavMenu() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const active = toolsRouteActive(location.pathname);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (rootRef.current && target && !rootRef.current.contains(target)) setOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open]);

  return (
    <div className="projects-nav-menu tools-nav-menu" ref={rootRef}>
      <button
        type="button"
        className={`tools-nav-label${active ? " active" : ""}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        Tools
      </button>
      <button
        type="button"
        className="projects-nav-caret"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Tools menu"
        onClick={() => setOpen((value) => !value)}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {open ? <path d="M6 15l6 -6l6 6" /> : <path d="M6 9l6 6l6 -6" />}
        </svg>
      </button>
      {open ? (
        <div id={menuId} className="user-account-menu-dropdown projects-nav-dropdown" role="menu">
          <NavLink to="/meetings" role="menuitem" className="user-account-menu-item" onClick={() => setOpen(false)}>
            <MeetingIcon />
            <span>Meeting</span>
          </NavLink>
          <NavLink to="/read-invoice" role="menuitem" className="user-account-menu-item" onClick={() => setOpen(false)}>
            <InvoiceIcon />
            <span>Invoice Check</span>
          </NavLink>
          <NavLink to="/images-to-pdf" role="menuitem" className="user-account-menu-item" onClick={() => setOpen(false)}>
            <ImagePdfIcon />
            <span>Image PDF</span>
          </NavLink>
        </div>
      ) : null}
    </div>
  );
}
