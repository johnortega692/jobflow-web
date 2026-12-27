export type OfficeTheme = "dark" | "light";

const KEY = "jobflow-office-theme";
const THEME_COLOR_DARK = "#12151c";
const THEME_COLOR_LIGHT = "#f7f8fa";

export function readOfficeTheme(): OfficeTheme {
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyOfficeTheme(theme: OfficeTheme): void {
  const root = document.documentElement;
  if (theme === "light") root.setAttribute("data-theme", "light");
  else root.removeAttribute("data-theme");
  root.style.colorScheme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme === "light" ? THEME_COLOR_LIGHT : THEME_COLOR_DARK);
}

export function writeOfficeTheme(theme: OfficeTheme): void {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* ignore */
  }
  applyOfficeTheme(theme);
}
