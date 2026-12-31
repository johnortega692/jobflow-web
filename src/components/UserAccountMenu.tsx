import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { readOfficeTheme, writeOfficeTheme, type OfficeTheme } from "../lib/officeTheme";
import type { UserProfile } from "../types/userProfile";

type Props = {
  profile: UserProfile;
  email?: string | null;
  isAdmin?: boolean;
  onSignOut: () => void;
};

function initialsFor(name: string, email?: string | null): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  const local = email?.trim().split("@")[0] ?? "";
  return local ? local.slice(0, 2).toUpperCase() : "?";
}

function ChevronIcon({ up }: { up: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {up ? <path d="M6 15l6 -6l6 6" /> : <path d="M6 9l6 6l6 -6" />}
    </svg>
  );
}

function FieldViewIcon() {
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
      <path d="M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z" />
      <path d="M7 8h10" />
      <path d="M7 12h10" />
      <path d="M7 16h6" />
    </svg>
  );
}

function BrushIcon() {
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
      <path d="M3 21v-4a4 4 0 1 1 4 4h-4" />
      <path d="M21 3a16 16 0 0 0 -12.8 10.2" />
      <path d="M21 3a16 16 0 0 1 -10.2 12.8" />
      <path d="M10.6 9a9 9 0 0 1 4.4 4.4" />
    </svg>
  );
}

function SettingsIcon() {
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
      <path stroke="none" d="M0 0h24v24H0z" fill="none" />
      <path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065" />
      <path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0" />
    </svg>
  );
}

function SunIcon() {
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
      <path d="M12 3v1" />
      <path d="M12 20v1" />
      <path d="M3 12h1" />
      <path d="M20 12h1" />
      <path d="M5.6 5.6l.7 .7" />
      <path d="M17.7 17.7l.7 .7" />
      <path d="M18.4 5.6l-.7 .7" />
      <path d="M6.3 17.7l-.7 .7" />
      <path d="M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0 -8" />
    </svg>
  );
}

function MoonIcon() {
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
      <path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z" />
    </svg>
  );
}

function SignOutIcon() {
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
      <path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2" />
      <path d="M9 12h12l-3 -3" />
      <path d="M18 15l3 -3" />
    </svg>
  );
}

export function UserAccountMenu({ profile, email, isAdmin = false, onSignOut }: Props) {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState<OfficeTheme>(() => readOfficeTheme());
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const name = profile.name.trim() || email?.trim() || "Account";
  const title = profile.title.trim();

  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    function onPointerDown(event: MouseEvent | TouchEvent) {
      const target = event.target as Node | null;
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setOpen(false);
      }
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

  function chooseTheme(next: OfficeTheme) {
    writeOfficeTheme(next);
    setTheme(next);
  }

  return (
    <div className="user-account-menu" ref={rootRef}>
      <button
        type="button"
        className="user-account-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Account menu"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="user-account-menu-avatar" aria-hidden="true">
          {initialsFor(profile.name, email)}
        </span>
        <span className="user-account-menu-name">{name}</span>
        <span className="user-account-menu-chevron">
          <ChevronIcon up={open} />
        </span>
      </button>

      {open ? (
        <div id={menuId} className="user-account-menu-dropdown user-account-menu-panel" role="menu">
          <div className="user-account-menu-header">
            <div className="user-account-menu-header-name">
              <strong>{name}</strong>
              {isAdmin ? <span className="user-account-admin-badge">Admin</span> : null}
            </div>
            {title ? <span className="user-account-menu-header-title">{title}</span> : null}
          </div>
          <div className="user-account-menu-divider" role="separator" />
          <div className="user-account-menu-label">Tools</div>
          <Link
            to="/brush-out-request"
            role="menuitem"
            className="user-account-menu-item"
            onClick={() => setOpen(false)}
          >
            <BrushIcon />
            <span>Brush-out request</span>
          </Link>
          <Link
            to="/field"
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            className="user-account-menu-item"
            onClick={() => setOpen(false)}
          >
            <FieldViewIcon />
            <span>Field view</span>
          </Link>
          <div className="user-account-menu-divider" role="separator" />
          <Link
            to="/settings"
            role="menuitem"
            className="user-account-menu-item"
            onClick={() => setOpen(false)}
          >
            <SettingsIcon />
            <span>Settings</span>
          </Link>
          <div className="user-account-menu-divider" role="separator" />
          <div className="user-account-menu-footer">
            <button
              type="button"
              role="menuitem"
              className="user-account-menu-item user-account-menu-item--danger"
              onClick={() => {
                setOpen(false);
                onSignOut();
              }}
            >
              <SignOutIcon />
              <span>Sign out</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="user-account-theme-icon"
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => chooseTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
