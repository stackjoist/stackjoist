# Tasks

Status values: Todo / In Progress / Blocked / Done. Phases follow the approved baseline with all four recipes in v0.1 (ADR-001).

## Roadmap

| Phase | Goal                                                                                                                         | Depends on | Status            |
| ----- | ---------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------- |
| P0    | Audit, baseline, decisions, docs                                                                                             | —          | Done              |
| P1    | CLI core                                                                                                                     | P0         | Done              |
| P2    | Recipe engine + Express + MongoDB + Mongoose                                                                                 | P1         | Done              |
| P3    | Add-on engine + `ai-workflows` (Claude Code) + `ci-github`                                                                   | P1         | Done              |
| P4    | Vite + React + TS + Tailwind                                                                                                 | P2         | Done              |
| P5    | Next.js + TS + Tailwind                                                                                                      | P4         | Done              |
| P6    | NestJS + PostgreSQL + Prisma 7.x                                                                                             | P2         | Done              |
| P7    | CI, docs, release readiness v0.1 (no publish)                                                                                | P2–P6      | Done (2026-12-14) |
| P8    | Multi-agent: Codex + Google Antigravity adapters; expanded skills library (UI/UX design, and more, owner request 2026-10-26) | P3         | Todo              |

---

## P0 — Baseline

| ID   | Task                                                                                                                    | Status |
| ---- | ----------------------------------------------------------------------------------------------------------------------- | ------ |
| T0.1 | Repository audit                                                                                                        | Done   |
| T0.2 | Baseline proposal                                                                                                       | Done   |
| T0.3 | Split proposal into PRD/ARCHITECTURE/DECISIONS/TASKS/TESTING/SECURITY/COMPATIBILITY/AI-WORKFLOWS; delete proposal files | Done   |

## P1 — CLI core

**Goal:** a tested, packable CLI skeleton with safe primitives that all later phases reuse.
**Non-goals:** any recipe content, add-ons, AI assets.

| ID    | Task                             | Acceptance criteria                                                                                                                                                                                                                                                         | Verification                                                          | Status |
| ----- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------ |
| T1.1  | Package scaffold                 | `package.json` (name, two bins, ESM, engines, `files`, MIT), tsconfig (strict), ESLint flat config incl. import-direction rule, Prettier, Vitest, `.gitignore`, LICENSE                                                                                                     | `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm build` pass | Done   |
| T1.2  | TypeScript 6 vs 7 decision       | Decided by `typescript-eslint` peer range                                                                                                                                                                                                                                   | ADR-008                                                               | Done   |
| T1.3  | Errors, exit codes, logger       | Typed errors → stable exit codes; pretty and `--json` output; no stack traces for user errors unless `--debug`                                                                                                                                                              | unit tests                                                            | Done   |
| T1.4  | Name/path validation             | Rejects invalid npm names, traversal, absolute paths, Windows reserved names, trailing dot/space; resolves target inside cwd                                                                                                                                                | table-driven unit tests                                               | Done   |
| T1.5  | fs-safe: target checks + staging | Refuses non-empty/symlinked targets; staging dir with marker; atomic rename; cleanup removes only marked staging dir                                                                                                                                                        | unit + integration on temp dirs                                       | Done   |
| T1.6  | exec + package-manager adapter   | execa wrapper (arrays, no shell, timeout, abort); detects npm/pnpm/yarn/bun from `npm_config_user_agent` and lockfiles; unsupported PMs give a clear error                                                                                                                  | unit tests with fake processes                                        | Done   |
| T1.7  | `create` skeleton                | Prompts (name, recipe, PM) with cancel handling; install/git via `--no-install`/`--no-git` (default on); flags `--template --pm --yes --dry-run --no-install --no-git --json`; prints plan; no recipe yet → clear "no recipes available" path tested via a test-only recipe | CLI integration tests                                                 | Done   |
| T1.8  | `list`                           | Lists recipes/add-ons from registries (empty registries handled); `--json`                                                                                                                                                                                                  | CLI integration tests                                                 | Done   |
| T1.9  | `doctor`                         | Reports Node, npm/pnpm, git versions and support status; non-zero exit when requirements fail                                                                                                                                                                               | CLI integration tests                                                 | Done   |
| T1.10 | Pack-and-install smoke           | `npm pack` → install tarball in temp dir → `create-stackjoist --help`, `stackjoist list`, `doctor` run                                                                                                                                                                      | scripted test                                                         | Done   |
| T1.11 | DEVELOPMENT.md + minimal README  | Verified commands only; README states current status honestly                                                                                                                                                                                                               | review                                                                | Done   |

## P2 — Recipe engine + Express + MongoDB + Mongoose

**Goal:** the first real template, generated from first-party files shipped in the package, and verified by actually installing and testing the generated project.
**Non-goals:** upstream generators (P4+), add-ons (P3), a `--verify` flag on `create` (decide after P4), production deployment config.

| ID   | Task                         | Acceptance criteria                                                                                                                                                                                                                                                                            | Verification                                    | Status |
| ---- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------ |
| T2.1 | Template asset loader        | Recipes read files from `assets/templates/<id>/` in both the source tree and an installed tarball; dotfiles npm strips (`.gitignore`) are stored as `_gitignore` and renamed; only listed placeholders are substituted                                                                         | unit tests + pack smoke                         | Done   |
| T2.2 | Express + Mongoose template  | Express 5, Mongoose 9, Zod 4 env + request validation, helmet, configurable CORS, pino logging, `app`/`server` split, `/health` + `/health/ready`, central 404/error handling, graceful shutdown, startup failure exits non-zero, Docker Compose MongoDB, `.env.example`, example `notes` CRUD | generated project's own tests                   | Done   |
| T2.3 | Generated-project tests      | Unit tests (env, errors, validation) + HTTP integration tests (Supertest + mongodb-memory-server) incl. invalid input, invalid ObjectId, 404, pagination limits, startup + shutdown                                                                                                            | run inside generated project                    | Done   |
| T2.4 | Recipe registration + engine | `express-mongoose` in the registry; `plan()` async; package.json generated from code with tested version ranges; next steps printed                                                                                                                                                            | unit tests for the plan                         | Done   |
| T2.5 | Verify runner                | `src/verify` runs a recipe's checks and reports PASS/FAIL/NOT RUN/BLOCKED                                                                                                                                                                                                                      | unit tests                                      | Done   |
| T2.6 | Full recipe verification     | Script generates the recipe with npm and with pnpm in temp dirs → install → typecheck → lint → test → build; Compose file validated where Docker exists, else BLOCKED                                                                                                                          | `pnpm test:recipes` output recorded in PROGRESS | Done   |

## P3 — Add-on engine + AI workflows (Claude Code) + CI add-on

**Goal:** `stackjoist add <id>` safely changes an existing project, starting with the AI workflow and a GitHub Actions CI workflow.
**Non-goals:** add-on removal, adapters for other agents (P8), qualitative evaluation of skills (manual checklist only).

| ID   | Task                                 | Acceptance criteria                                                                                                                                                                                                                                                                                             | Verification         | Status |
| ---- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------ |
| T3.1 | Project inspector + state            | Reads package.json, lockfiles, frameworks, git; `.stackjoist/state.json` records installed add-ons and the sha256 of every managed file                                                                                                                                                                         | unit tests           | Done   |
| T3.2 | Add-on engine                        | Change types: create / update / unchanged / adopt / sidecar (user-edited managed file → `<file>.stackjoist-new`) / conflict (unmanaged, differing file); preview; conflicts block `--yes` and need confirmation interactively; backups of every modified file in `.stackjoist/backups/<ts>/`; re-run is a no-op | unit + fixture tests | Done   |
| T3.3 | `add` command                        | `add <id> [--dir] [--dry-run] [--yes] [--json]`; lists every changed file; `list` shows add-ons                                                                                                                                                                                                                 | CLI tests            | Done   |
| T3.4 | AI assets                            | Owner AGENTS.md verbatim; 10 skills + `orchestrate`; 6 subagents; 3 hooks (Node, exec form); `workflow.json` version                                                                                                                                                                                            | validators           | Done   |
| T3.5 | Claude Code adapter (`ai-workflows`) | Writes AGENTS.md, CLAUDE.md import line, `.claude/skills`, `.claude/agents`, `.claude/hooks`; merges hooks + `permissions.ask` into `.claude/settings.json` without touching user keys; never adds allow rules or bypass modes                                                                                  | fixture tests        | Done   |
| T3.6 | Validators                           | Frontmatter schema (required fields, name rules, 1,536-char description cap, unknown fields), reference integrity, policy integrity, hook stdin fixtures                                                                                                                                                        | unit tests           | Done   |
| T3.7 | `ci-github` add-on                   | `.github/workflows/ci.yml` for npm/pnpm running the scripts the project actually has; least-privilege permissions                                                                                                                                                                                               | fixture tests        | Done   |
| T3.8 | Docs                                 | AI-WORKFLOWS.md updated to the implemented state, with a manual checklist                                                                                                                                                                                                                                       | review               | Done   |

## P4 — Vite + React + TypeScript + Tailwind

**Goal:** the first upstream + overlay recipe, verified end to end including a browser.
**Non-goals:** routing, data fetching, state libraries, Firefox/WebKit E2E, a CI E2E job (P7), a generator canary (P7).

| ID   | Task                     | Acceptance criteria                                                                                                                                                                                                      | Verification                   | Status |
| ---- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ | ------ |
| T4.1 | Upstream plan operations | `expect-tree` (exact sha256 match, clear error naming missing/changed/unexpected files), `hoist` (never over existing entries), `write` with `replace` (target must exist), `remove` (also removes emptied dirs)         | unit tests on temp dirs        | Done   |
| T4.2 | Pinned generator         | create-vite 9.4.0 via `npm exec --yes --` / `pnpm dlx`; manifest of all 18 output files; `scripts/upstream-manifest.mjs` to regenerate it                                                                                | unit tests; npm + pnpm runs    | Done   |
| T4.3 | Overlay                  | Tailwind 4 (`@tailwindcss/vite`); light/dark/system theme with no flash on load; accessible example page (landmarks, skip link, focus styles, native radio group, live region); Prettier; unused demo assets removed     | generated project's checks     | Done   |
| T4.4 | Generated-project tests  | Vitest + Testing Library (theme logic, counter, theme switching, persistence, system mode); Playwright + axe (WCAG 2.2 AA tags) at 375/768/1280 px: heading, overflow, light + dark axe, system mode, no-flash, keyboard | run inside generated project   | Done   |
| T4.5 | Registration + scripts   | `vite-react` in the registry; verify steps typecheck, lint, format, test, build, e2e:install, e2e; `verify-recipes` checks Compose only where a Compose file exists; pack smoke dry-runs the recipe from the tarball     | `pnpm check`, `pnpm test:pack` | Done   |
| T4.6 | Full recipe verification | npm and pnpm in temp dirs: create + install → all verify steps PASS                                                                                                                                                      | `pnpm test:recipes`            | Done   |
| T4.7 | Docs                     | ADR-016, ADR-017, COMPATIBILITY, ARCHITECTURE, SECURITY, TESTING, DEVELOPMENT, README                                                                                                                                    | review                         | Done   |

## P5 — Next.js + TypeScript + Tailwind

**Goal:** the second upstream + overlay recipe, at the same quality bar as P4, after refreshing dependency versions (owner request 2026-12-12).
**Non-goals:** API routes, data fetching, auth, Firefox/WebKit E2E, CI E2E job (P7).

| ID   | Task                     | Acceptance criteria                                                                                                                                                                                     | Verification                 | Status |
| ---- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------ |
| T5.0 | Dependency refresh       | StackJoist and Express recipe on current versions (helmet 9, mongodb-memory-server 12, mongoose 9.13, …); pnpm 12.29 with its minimum-release-age policy intact (no exclusions)                         | `pnpm check`; Express recipe | Done   |
| T5.1 | Shared upstream helpers  | `src/recipes/upstream.ts` (`Upstream`, `upstreamOps`, `overlayOps`, `removeOps`); vite-react uses it                                                                                                    | unit tests                   | Done   |
| T5.2 | Pinned generator         | create-next-app 16.5.1 with every option explicit (saved preferences cannot change output); manifest of 17 files; identical output via npm exec and pnpm dlx                                            | unit tests; npm + pnpm runs  | Done   |
| T5.3 | Overlay                  | Upstream AGENTS.md/next.config kept (ADR-018); system fonts instead of Google Fonts; SSR-safe light/dark/system theme (`useSyncExternalStore`, inline head script, no flash); accessible page; Prettier | generated project's checks   | Done   |
| T5.4 | Generated-project tests  | Vitest + Testing Library (theme logic incl. inline script, page, persistence, system mode); Playwright + axe at 375/768/1280 px incl. console errors, no-flash, keyboard; `next typegen` before `tsc`   | run inside generated project | Done   |
| T5.5 | Registration + scripts   | `nextjs` in the registry; pack smoke dry-runs it; our verification runs set `NEXT_TELEMETRY_DISABLED=1`                                                                                                 | `pnpm check`                 | Done   |
| T5.6 | Full recipe verification | All three recipes with npm and pnpm: every verify step PASS                                                                                                                                             | `pnpm test:recipes`          | Done   |
| T5.7 | Docs                     | ADR-018, COMPATIBILITY, ARCHITECTURE, SECURITY, TESTING, README, PROGRESS                                                                                                                               | review                       | Done   |

## P6 — NestJS + PostgreSQL + Prisma 7.x

**Goal:** the third upstream + overlay recipe: an API at the Express recipe's quality bar, on NestJS with PostgreSQL through Prisma 7 (stable line).
**Non-goals:** auth, rate limiting, Swagger/OpenAPI, production database setup, deployment, Prisma 8 (release candidate only).

| ID   | Task                     | Acceptance criteria                                                                                                                                                                                                                                                                              | Verification                 | Status |
| ---- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- | ------ |
| T6.1 | Pinned generator         | `@nestjs/cli` 12.0.15 `new` with every option explicit (ESM, strict, no install, no git, no Observe); `Upstream.command` puts `new` before the directory; manifest of 18 files                                                                                                                   | unit tests; npm + pnpm runs  | Done   |
| T6.2 | Line endings             | The Nest CLI writes CRLF on Windows: new `normalize-eol` plan op converts text files to LF before the hash check (binary files untouched), so the manifest is the same on every OS (ADR-019)                                                                                                     | unit tests                   | Done   |
| T6.3 | Overlay                  | Notes CRUD + pagination, `/health` + `/health/ready` (503 without DB), uniform error shape, Zod via `StandardSchemaValidationPipe`, Zod-validated env, helmet, CORS allow-list, body limit, clean startup failure, Prisma 7 with `@prisma/adapter-pg`, initial migration, local Compose Postgres | generated project's checks   | Done   |
| T6.4 | Generated-project tests  | Unit tests (env, schemas, error mapping); e2e against a real PostgreSQL without Docker (`@prisma/dev`, migrations applied) or `TEST_DATABASE_URL`; mutation checks fail the suite                                                                                                                | run inside generated project | Done   |
| T6.5 | Registration + scripts   | `nestjs-prisma` in the registry; pack smoke dry-runs it                                                                                                                                                                                                                                          | `pnpm check`                 | Done   |
| T6.6 | Full recipe verification | npm and pnpm: typecheck, lint, format, test, test:e2e, build PASS                                                                                                                                                                                                                                | `pnpm test:recipes`          | Done   |
| T6.7 | Docs                     | ADR-019, COMPATIBILITY, ARCHITECTURE, SECURITY, TESTING, README, PROGRESS                                                                                                                                                                                                                        | review                       | Done   |

## P7 — CI, docs, release readiness v0.1 (no publish)

**Goal:** prove v0.1 on Linux, Windows and macOS in CI, catch upstream changes and leaked secrets, and prepare a safe, manual release path.
**Non-goals:** publishing to npm or creating a GitHub Release (owner action), a docs website, E2E in the `ci-github` add-on, SEO copy (needs an approved keyword list).

| ID   | Task                    | Acceptance criteria                                                                                                                                                                                                  | Verification                                     | Status                                              |
| ---- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------------------------------- |
| T7.1 | CI workflow             | `pnpm check` on Ubuntu + Windows × Node 22/24 on push and PR; `pnpm audit --prod`; gitleaks CLI over full history; SHA-pinned actions; read-only permissions                                                         | YAML parse + pin check locally; GitHub run       | Done (GitHub runs green 2026-12-13)                 |
| T7.2 | Nightly recipe workflow | `verify-recipes` for every recipe on Ubuntu (PostgreSQL service, Docker), Windows, macOS; manual run for one recipe; results table on the run summary                                                                | YAML parse locally; GitHub run                   | Done (GitHub run 12/12 green 2026-12-14)            |
| T7.3 | Upstream canary         | `scripts/upstream-canary.mjs` + weekly workflow on Ubuntu/Windows/macOS: regenerates the pinned versions against the manifests, reports newer releases, fails when either differs; shared `scripts/lib/upstream.mjs` | local run; diff path checked with an old version | Done (GitHub run green 2026-12-13)                  |
| T7.4 | Secret scan             | gitleaks v8.30.1 over the full history: no leaks; the one false positive (fake AWS key fixture) built at runtime and listed in `.gitleaksignore`                                                                     | local gitleaks run                               | Done                                                |
| T7.5 | Release tooling         | `scripts/release-check.mjs` (+ tests) and manual `release.yml` (environment approval, trusted publishing, publish before tag/Release)                                                                                | unit tests; YAML parse                           | Done (first real run is the owner's v0.1.0 release) |
| T7.6 | Docs                    | CHANGELOG.md, RELEASING.md, ADR-020, DEVELOPMENT, TESTING, SECURITY, README, PROGRESS                                                                                                                                | review                                           | Done                                                |

## AGENTS.md policy block (owner request, 2026-12-13)

**Goal:** `add ai-workflows` works in projects whose generator (create-next-app, Nest CLI) or owner already wrote an `AGENTS.md`, without touching their text (ADR-021).
**Non-goals:** blocks in other files (`CLAUDE.md` stays a whole managed/merged file), three-way merges, automated removal.

| ID   | Task          | Acceptance criteria                                                                                                                                                                               | Verification                                    | Status |
| ---- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- | ------ |
| TB.1 | Block helpers | `src/addons/blocks.ts`: find (absent / found / malformed), insert at the top, replace in place, keep CRLF/LF                                                                                      | `test/unit/blocks.test.ts`                      | Done   |
| TB.2 | Engine        | `block` change kind; state tracks the block body hash; outside edits ignored; edited block → sidecar; untracked different block → conflict; broken markers → conflict, nothing written; migration | `test/unit/addon-engine.test.ts`, mutation runs | Done   |
| TB.3 | ai-workflows  | `AGENTS.md` written as the `policy` block; post-install check validates the block body                                                                                                            | `test/unit/add.test.ts`                         | Done   |
| TB.4 | Real projects | Generated `nextjs` and `nestjs-prisma`: install PASS, framework text unchanged, survives `next dev`, re-run up to date                                                                            | manual run                                      | Done   |
| TB.5 | Docs          | ADR-021 (+ ADR-003/ADR-018 notes), AI-WORKFLOWS, README, CHANGELOG, ARCHITECTURE, TESTING, PROGRESS                                                                                               | review                                          | Done   |

## P8 — Multi-agent adapters and expanded skills (owner request, 2026-10-26)

**Goal:** the same AI workflow for more coding agents, and a larger skills library.
**Scope (to be detailed when P8 starts):**

- Adapters for **OpenAI Codex** and **Google Antigravity**, each verified against that agent's current official docs (file locations, skill/rule format, subagent and hook support) before any compatibility is claimed. The neutral definitions in `assets/ai/` (P3) are designed so adapters can be added without rewriting skills.
- More skills beyond the P3 core set, for example a **UI/UX design** skill (layout, typography, spacing, design-system use, responsive and accessible design). Each new skill keeps the P3 quality bar: clear triggers, steps, safety limits, verification and an honest definition of done.
- Input: the owner's existing `multi-agent-setup` skill (Antigravity / OpenCode / Copilot setup) as a reference for what already works in practice.

**Open question for the owner:** keep P8 after v0.1, or move some of it into v0.1.
