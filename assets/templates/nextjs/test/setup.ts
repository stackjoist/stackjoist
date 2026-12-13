import * as matchers from "@testing-library/jest-dom/matchers";
import type {} from "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { matchMedia, media } from "./media";

// Extend Vitest's own `expect`: '@testing-library/jest-dom/vitest' imports vitest through
// Node's resolver, which can load a second copy when the project path is an 8.3 short path
// (Windows), so its matchers would land on the wrong `expect`. The type import keeps the types.
expect.extend(matchers);

beforeEach(() => {
  media.prefersDark = false;
  vi.stubGlobal("matchMedia", matchMedia);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});
