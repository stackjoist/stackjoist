# Progress

## Current phase

**P4 — Vite + React + TypeScript + Tailwind: Done** (2026-12-12). Next: P5 (Next.js + TypeScript + Tailwind recipe).

## Last completed

- P1 CLI core, P2 Express + MongoDB + Mongoose recipe, P3 add-on engine + `ai-workflows` + `ci-github` (see git history and TASKS.md).
- P4:
  - Plan operations for upstream recipes: `expect-tree` (sha256 manifest must match exactly), `hoist`, `write` with `replace`, `remove` (ADR-016).
  - `vite-react` recipe: create-vite **9.4.0** (`react-ts`) pinned and hash-checked, run through `npm exec --yes --` or `pnpm dlx`; upstream's TypeScript 7 + oxlint kept (ADR-017, owner approved).
  - Overlay: Tailwind 4, light/dark/system theme applied before first paint, accessible example page, Prettier, Vitest + Testing Library, Playwright + axe at 375/768/1280 px.
  - `scripts/upstream-manifest.mjs` regenerates the manifest after a deliberate generator bump; `verify-recipes` checks Compose only where a Compose file exists; pack smoke dry-runs `vite-react` from the tarball.

## Verification (Windows 11, Node 24.22.3, npm 12.2.2, pnpm 12.15.0)

| Check                                                                                                                          | Result                                                 |
| ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| `pnpm check`: typecheck, lint, format, build, 212 tests in 15 files, pack smoke                                                | PASS                                                   |
| `pnpm test:recipes --recipe vite-react` (npm and pnpm): create + install, typecheck, lint, format, test, build, e2e (18 tests) | PASS                                                   |
| `pnpm test:recipes --recipe express-mongoose` (regression after the plan executor change)                                      | PASS                                                   |
| E2E stability: keyboard test 180/180 runs after a fix (it was flaky, 1/90, before waiting for the first render)                | PASS                                                   |
| Tests catch real defects: removing the inline theme script or lowering text contrast makes the E2E suite fail as expected      | PASS                                                   |
| UI/UX: screenshots at 375, 768, 1280 px in light and dark reviewed (layout, focus ring, no overflow)                           | PASS                                                   |
| Theme: light, dark, system (OS setting), persistence across reload, no flash on load                                           | PASS (automated)                                       |
| Accessibility: axe WCAG 2.2 AA rules in light and dark; keyboard-only flow                                                     | PASS (automated); screen-reader check NOT RUN (manual) |
| Security: `pnpm audit` and `npm audit` in the generated project                                                                | PASS (0 known vulnerabilities)                         |
| Firefox / WebKit, Linux/macOS, Node 22/26                                                                                      | NOT RUN: Chromium only; CI matrix in P7                |
| Docker-based checks (Express Compose file)                                                                                     | BLOCKED: Docker not installed                          |

## Known issues / notes

- Creating `vite-react` needs network access to the npm registry (the generator is downloaded at its pinned version).
- The Vite recipe uses TS 7 + oxlint, the Express recipe TS 6 + ESLint (ADR-017).
- The `ci-github` add-on does not run E2E tests; a browser E2E job is a P7 candidate.
- Carried over: reviewer subagents can still change files through Bash; hooks fail open; add-on removal is manual; owner actions pending (trademark search, domain).

## Next

P5: Next.js + TypeScript + Tailwind recipe (create-next-app pinned and hash-checked with the P4 operations, same theme/accessibility/E2E bar).
