import { useEffect, useSyncExternalStore } from "react";
import {
  applyTheme,
  DARK_QUERY,
  readPreference,
  resolveTheme,
  savePreference,
  type ThemePreference,
} from "./theme";

const CHANGE_EVENT = "themepreferencechange";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

const getSnapshot = () => readPreference(window.localStorage);
// The server cannot know the saved choice; React re-renders after hydration.
const getServerSnapshot = (): ThemePreference => "system";

/** The user's theme preference, kept in sync with the page, other tabs and, for "system", the OS. */
export function useTheme(): [ThemePreference, (next: ThemePreference) => void] {
  const preference = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const update = () => {
      applyTheme(
        resolveTheme(preference, media.matches),
        document.documentElement,
      );
    };
    update();
    if (preference !== "system") return;
    media.addEventListener("change", update);
    return () => {
      media.removeEventListener("change", update);
    };
  }, [preference]);

  const choose = (next: ThemePreference) => {
    savePreference(window.localStorage, next);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  };
  return [preference, choose];
}
