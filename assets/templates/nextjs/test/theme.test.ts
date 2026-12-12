import { describe, expect, it } from "vitest";
import {
  applyTheme,
  readPreference,
  resolveTheme,
  savePreference,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
} from "@/lib/theme";
import { media } from "./media";

describe("readPreference", () => {
  it("returns a saved, valid preference", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(readPreference(localStorage)).toBe("dark");
  });

  it('falls back to "system" for missing or unknown values', () => {
    expect(readPreference(localStorage)).toBe("system");
    localStorage.setItem(THEME_STORAGE_KEY, "purple");
    expect(readPreference(localStorage)).toBe("system");
  });

  it('falls back to "system" when storage is blocked', () => {
    const blocked = {
      getItem: () => {
        throw new Error("SecurityError");
      },
    };
    expect(readPreference(blocked)).toBe("system");
  });
});

describe("savePreference", () => {
  it("stores light/dark and clears the key for system", () => {
    savePreference(localStorage, "light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    savePreference(localStorage, "system");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });
});

describe("resolveTheme", () => {
  it.each([
    ["light", false, "light"],
    ["light", true, "light"],
    ["dark", false, "dark"],
    ["system", false, "light"],
    ["system", true, "dark"],
  ] as const)(
    "%s with system dark=%s → %s",
    (preference, systemDark, expected) => {
      expect(resolveTheme(preference, systemDark)).toBe(expected);
    },
  );
});

describe("applyTheme", () => {
  it("toggles the dark class on the root element", () => {
    const root = document.createElement("html");
    applyTheme("dark", root);
    expect(root).toHaveClass("dark");
    applyTheme("light", root);
    expect(root).not.toHaveClass("dark");
  });
});

describe("THEME_SCRIPT", () => {
  it.each([
    ["dark", false, true],
    ["light", true, false],
    [null, true, true],
    [null, false, false],
  ])("saved=%s, system dark=%s → dark=%s", (saved, systemDark, expected) => {
    if (saved) localStorage.setItem(THEME_STORAGE_KEY, saved);
    media.prefersDark = systemDark;
    new Function(THEME_SCRIPT)();
    expect(document.documentElement.classList.contains("dark")).toBe(expected);
  });
});
