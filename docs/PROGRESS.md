# Progress

## Current phase

**P5 — Next.js + TypeScript + Tailwind: Done** (2026-12-12). Next: P6 (NestJS + PostgreSQL + Prisma 7.x recipe).

## Last completed

- P1–P4: CLI core, Express + Mongoose, add-on engine + `ai-workflows` + `ci-github`, Vite + React + Tailwind (see git history and TASKS.md).
- P5:
  - Dependency refresh (owner request): StackJoist and the Express recipe on current versions (helmet 9, mongodb-memory-server 12, mongoose 9.13, …), pnpm 12.29.0. pnpm's minimum-release-age policy is kept intact: no exclusions are committed (eslint ^10.16.0 instead of the one-day-old 10.17.0).
  - Shared upstream helpers (`src/recipes/upstream.ts`), used by `vite-react` and `nextjs`.
  - `nextjs` recipe: create-next-app **16.5.1** pinned, every option explicit, output hash-checked; upstream toolchain, `AGENTS.md` and `next.config.ts` kept (ADR-018, owner decision); system fonts instead of Google Fonts; SSR-safe theme; Vitest + Testing Library; Playwright + axe.
  - E2E servers in both UI templates no longer reuse whatever listens on the port (that made a run test another local app); `E2E_PORT` overrides the port, and `verify-recipes` picks a free one.

## Verification (Windows 11, Node 24.22.3, npm 12.2.2, pnpm 12.29.0)

| Check                                                                                                                    | Result                                                 |
| ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| `pnpm check`: typecheck, lint, format, build, 219 tests, pack smoke (dry-runs of vite-react and nextjs from the tarball) | PASS                                                   |
| `pnpm test:recipes` express-mongoose, npm + pnpm (after the dependency refresh)                                          | PASS (Compose check BLOCKED: no Docker)                |
| `pnpm test:recipes` vite-react + nextjs, npm + pnpm, all steps incl. E2E (after the E2E port fix)                        | PASS                                                   |
| Next.js E2E stability: 168/168 runs                                                                                      | PASS                                                   |
| Tests catch real defects: removing the inline theme script fails the no-flash test                                       | PASS                                                   |
| Hydration mismatches (e.g. missing `suppressHydrationWarning`)                                                           | NOT DETECTABLE in production E2E; documented gap       |
| Port collision: a foreign server on the E2E port now gives a clear error instead of testing the wrong app                | PASS                                                   |
| `add ai-workflows --dry-run` on a generated Next.js project: `AGENTS.md` reported as conflict (as stated in ADR-018)     | PASS (manual)                                          |
| UI/UX: screenshots at 375, 768, 1280 px in light and dark reviewed                                                       | PASS                                                   |
| Accessibility: axe WCAG 2.2 AA in light and dark; keyboard-only flow                                                     | PASS (automated); screen-reader check NOT RUN (manual) |
| Security: `pnpm audit --prod` for StackJoist                                                                             | PASS                                                   |
| Firefox / WebKit, Linux/macOS, Node 22/26                                                                                | NOT RUN: Chromium only; CI matrix in P7                |

## Known issues / notes

- `add ai-workflows` conflicts on `AGENTS.md` in Next.js projects, and `next dev` appends Next.js blocks to it (ADR-018). Follow-up candidate: an `AGENTS.md` merge strategy in the add-on engine.
- Upstream recipes need network access to the npm registry during `create`.
- Early manual runs during P5 executed `next build` before telemetry was disabled for our verification, so Next.js may have sent anonymous telemetry from this machine; `verify-recipes` now sets `NEXT_TELEMETRY_DISABLED=1`.
- `ci-github` does not run E2E tests (P7 candidate).
- Carried over: reviewer subagents can change files through Bash; hooks fail open; add-on removal is manual; owner actions pending (trademark search, domain).

## Next

P6: NestJS + PostgreSQL + Prisma 7.x recipe (check current @nestjs/cli and Prisma 7.x versions first; DB tests via a CI Postgres service, BLOCKED locally without Docker).
