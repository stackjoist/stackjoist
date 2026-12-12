# Progress

## Current phase

**P6 — NestJS + PostgreSQL + Prisma 7.x: Done** (2026-12-12). Next: P7 (CI, docs, release readiness; no publish).

## Last completed

- P1–P5: CLI core, Express + Mongoose, add-on engine + `ai-workflows` + `ci-github`, Vite + React + Tailwind, Next.js + Tailwind (see git history and TASKS.md).
- P6:
  - `nestjs-prisma` recipe: `@nestjs/cli` **12.0.15** `new` pinned (ESM, strict, every option explicit), output hash-checked; upstream toolchain, `AGENTS.md` and `CLAUDE.md` kept; `@nestjs/mau` and the `deploy` script dropped (ADR-019).
  - Overlay: notes CRUD + pagination, `/health` + `/health/ready`, uniform error shape, Zod via `StandardSchemaValidationPipe`, Zod-validated env, helmet, CORS allow-list, 100 kB body limit, one-line startup failure, Prisma 7.10.1 with `@prisma/adapter-pg`, initial migration, local Compose PostgreSQL 18.
  - Docker-free database tests: e2e starts `@prisma/dev` (PGlite) on free ports and applies the migrations; `TEST_DATABASE_URL` switches to a real PostgreSQL.
  - Engine: `Upstream.command` (for `nest new`) and a `normalize-eol` plan op (the Nest CLI writes CRLF on Windows) so one manifest fits every OS.
  - pnpm projects get an `allowBuilds` policy denying the `prisma` / `@prisma/engines` install scripts (npm 12 blocks them as well; not needed).
  - `verify-recipes`: a failed temp-folder cleanup (Windows `EBUSY`) is now a warning instead of a crash that hid the results.

## Verification (Windows 11, Node 24.22.3, npm 12.2.2, pnpm 12.29.0)

| Check                                                                                                    | Result                                                                    |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm check`: typecheck, lint, format, build, 234 tests, pack smoke (incl. a dry run of nestjs-prisma)   | PASS                                                                      |
| `pnpm test:recipes` nestjs-prisma, npm: typecheck, lint, format, test, test:e2e, build                   | PASS (Compose check BLOCKED: no Docker)                                   |
| `pnpm test:recipes` nestjs-prisma, pnpm (after adding the build policy; first run FAILED on it)          | PASS (Compose check BLOCKED: no Docker)                                   |
| Mutation checks: removing the 404 mapping fails 1 e2e test; removing helmet + error filter fails 5       | PASS                                                                      |
| Compiled server against PGlite: start, readiness, create/list, JSON logs in production                   | PASS                                                                      |
| Invalid env refused without echoing secrets; unreachable DB gives one fatal line and exit 1, no password | PASS                                                                      |
| `add ai-workflows --dry-run` on a generated NestJS project: `AGENTS.md` reported as conflict             | PASS (manual)                                                             |
| Security: `npm audit` on the generated NestJS project                                                    | FAIL: 3 high (one advisory, `effect` via the Prisma CLI); see SECURITY.md |
| Graceful shutdown on SIGTERM                                                                             | NOT RUN: Windows cannot deliver SIGTERM                                   |
| Real PostgreSQL server (Compose / CI service), Linux/macOS, Node 22                                      | NOT RUN: no Docker here; CI in P7                                         |
| Earlier recipes (express-mongoose, vite-react, nextjs) after the shared engine change                    | Unit tests + pack smoke PASS; full re-run of those recipes NOT RUN in P6  |

## Known issues / notes

- `add ai-workflows` conflicts on `AGENTS.md` in Next.js projects, and `next dev` appends Next.js blocks to it (ADR-018). Follow-up candidate: an `AGENTS.md` merge strategy in the add-on engine.
- Upstream recipes need network access to the npm registry during `create`.
- Early manual runs during P5 executed `next build` before telemetry was disabled for our verification, so Next.js may have sent anonymous telemetry from this machine; `verify-recipes` now sets `NEXT_TELEMETRY_DISABLED=1`.
- `ci-github` does not run E2E tests (P7 candidate).
- NestJS: the Nest CLI's `AGENTS.md` still mentions the removed sample `AppController`/`AppService` (README says so); `add ai-workflows` conflicts on `AGENTS.md` as in Next.js.
- NestJS: `npm audit` advisory in `effect` (Prisma CLI only), waiting for a Prisma 7.x fix.
- Carried over: reviewer subagents can change files through Bash; hooks fail open; add-on removal is manual; owner actions pending (trademark search, domain).

## Next

P7: CI matrix (Linux/macOS/Windows, Node 22/24) including recipe verification with a real PostgreSQL service (`TEST_DATABASE_URL`) and Docker Compose checks, an upstream canary, docs and release readiness (no publish).
