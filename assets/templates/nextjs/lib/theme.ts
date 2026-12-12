export const THEME_PREFERENCES = ["light", "dark", "system"] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
export type Theme = "light" | "dark";

/** Must match THEME_SCRIPT below, which runs before React loads. */
export const THEME_STORAGE_KEY = "theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Inline script for <head>: applies the saved theme before the first paint, so
 * the page never flashes the wrong theme.
 */
export const THEME_SCRIPT = `(function () {
  var dark = false;
  try {
    var saved = localStorage.getItem("${THEME_STORAGE_KEY}");
    dark = saved === "dark" || (saved !== "light" && window.matchMedia("${DARK_QUERY}").matches);
  } catch (e) {}
  document.documentElement.classList.toggle("dark", dark);
})();`;

function isPreference(value: unknown): value is ThemePreference {
  return (THEME_PREFERENCES as readonly unknown[]).includes(value);
}

/** The saved preference, or "system" when nothing valid is stored or storage is blocked. */
export function readPreference(
  storage: Pick<Storage, "getItem">,
): ThemePreference {
  try {
    const saved = storage.getItem(THEME_STORAGE_KEY);
    return isPreference(saved) ? saved : "system";
  } catch {
    return "system";
  }
}

export function savePreference(
  storage: Pick<Storage, "setItem" | "removeItem">,
  preference: ThemePreference,
): void {
  try {
    if (preference === "system") storage.removeItem(THEME_STORAGE_KEY);
    else storage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage can be blocked; the choice then lasts until the page is reloaded.
  }
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): Theme {
  if (preference === "system") return systemPrefersDark ? "dark" : "light";
  return preference;
}

export function applyTheme(theme: Theme, root: HTMLElement): void {
  root.classList.toggle("dark", theme === "dark");
}
