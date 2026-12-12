"use client";

import { THEME_PREFERENCES, type ThemePreference } from "@/lib/theme";
import { useTheme } from "@/lib/use-theme";

const LABELS: Record<ThemePreference, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

/** A native radio group: keyboard and screen-reader support come from the browser. */
export function ThemeSwitcher() {
  const [preference, setPreference] = useTheme();

  return (
    <fieldset className="flex items-center gap-2">
      <legend className="sr-only">Theme</legend>
      <span
        aria-hidden="true"
        className="text-sm text-slate-600 dark:text-slate-300"
      >
        Theme
      </span>
      <div className="flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-600">
        {THEME_PREFERENCES.map((value) => (
          <label
            key={value}
            className="cursor-pointer rounded-md px-3 py-1.5 text-sm text-slate-700 has-checked:bg-slate-900 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo-600 dark:text-slate-200 dark:has-checked:bg-slate-100 dark:has-checked:text-slate-900 dark:has-focus-visible:outline-indigo-400"
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={preference === value}
              onChange={() => {
                setPreference(value);
              }}
              className="sr-only"
            />
            {LABELS[value]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
