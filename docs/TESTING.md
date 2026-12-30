# Testing

## Test layers

| Layer                        | Covers                                                                                                                                                                                                                                                                       | Runs                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Unit (`test/unit`)           | name/path validation, PM detection, plan building, errors/exit codes, settings merge, manifest schemas, hook scripts                                                                                                                                                         | every PR, all OS                                                  |
| CLI integration (`test/cli`) | built CLI (`node dist/cli/index.js`) in temp dirs: flags, `--dry-run`, `--yes`, invalid input, existing dir, cancellation, process failure, exit codes, `--json`                                                                                                             | every PR, ubuntu + windows                                        |
| Recipe generation (fast)     | generate without install; assert files, manifest, config shape                                                                                                                                                                                                               | every PR                                                          |
| Recipe verification (full)   | generate → install (npm, pnpm) → typecheck → lint → format → test → build → smoke (UI recipes: Playwright + axe at 375, 768 and 1280 px, light and dark themes)                                                                                                              | nightly, release, label-triggered                                 |
| DB-backed                    | Express on mongodb-memory-server; NestJS + Prisma e2e on `@prisma/dev` (PGlite, no Docker) or a real PostgreSQL via `TEST_DATABASE_URL`; Compose via `docker compose config`                                                                                                 | CI (Docker is not installed on the dev machine → BLOCKED locally) |
| Add-on                       | compatibility, conflicts, idempotency, update, recovery                                                                                                                                                                                                                      | every PR                                                          |
| AI workflow                  | frontmatter schema, references, policy integrity and split, installer fixtures per agent (Claude Code, Codex, Antigravity), generated Codex TOML and Antigravity agents, hooks.json merges, hook stdin fixtures (incl. Codex mode and `apply_patch`), no permission widening | every PR                                                          |
| Package distribution         | `npm pack` → inspect → install tarball in clean dir → run commands                                                                                                                                                                                                           | every PR (ubuntu), release (all OS)                               |
| Qualitative AI behaviour     | whether skills trigger and behave well in Claude Code, Codex and Antigravity                                                                                                                                                                                                 | manual checklist only; never reported as automated                |

Results are always reported as PASS / FAIL / NOT RUN / BLOCKED.

## Commands

See [DEVELOPMENT.md](DEVELOPMENT.md) for the verified commands and the CI workflows that run them (`ci.yml` on every push and PR, `recipes.yml` nightly, `canary.yml` weekly).

## Known gaps

- Docker-based checks cannot run on the current dev machine; they run in the nightly `recipes.yml` on Ubuntu. macOS is covered only by that nightly run. A macOS job marked cancelled with no steps never got a GitHub runner: count it as NOT RUN, not as a failure of the recipe, and re-run it.
- The workflows themselves are proven only by real GitHub runs after a push.
- UI recipe E2E runs in Chromium only; Firefox and WebKit are not tested. Automated axe checks do not replace a manual screen-reader check.
- Upstream-based recipes need network access to the npm registry during `create`.
- Next.js production builds do not report hydration mismatches, so E2E cannot catch them; a dev-server check is not automated.
- NestJS + Prisma e2e runs on PGlite locally; a real PostgreSQL server (`TEST_DATABASE_URL`) is planned for CI (P7). The Compose Postgres service is not exercised without Docker.
- Graceful shutdown on SIGTERM is not verified on Windows (Node cannot deliver SIGTERM there; the process is killed).
- Bun is not installed and not supported in v0.1.
- No automated test runs inside Codex or Antigravity; their output is checked against the documented formats (manual checklists in AI-WORKFLOWS.md). The Antigravity checklist passed once by hand (2026-12-30); in Codex (VS Code extension, Windows) skills, agents and hooks passed after the 2026-12-30 fixes, except the shell `.env` check, which is to be repeated. The Windows hook commands are also run through cmd.exe and PowerShell in the unit tests (Windows only). Antigravity has no StackJoist hooks yet.
