# Progress

## Current phase

**P7 — CI, docs, release readiness: done** (2026-12-14). `ci.yml`, `recipes.yml` (12/12 jobs) and `canary.yml` are green on GitHub. **v0.1.0 is published on npm** (by hand, see Next); `release.yml` has not run yet and takes over from the next release.

## Last completed

- P1–P6: CLI core, four verified templates (express-mongoose, vite-react, nextjs, nestjs-prisma), add-on engine with `ai-workflows` and `ci-github` (see git history and TASKS.md).
- P7 (owner decisions 2026-12-13, ADR-020):
  - `ci.yml`: `pnpm check` on Ubuntu + Windows × Node 22/24 for every push and PR; `pnpm audit --prod`; gitleaks CLI 8.30.1 (checksum-verified) over the full history.
  - `recipes.yml`: nightly + manual (one recipe or all) full recipe verification on Ubuntu (PostgreSQL 18 service via `TEST_DATABASE_URL`, Docker Compose check, Playwright system libraries), Windows and macOS; results table on the run summary.
  - `canary.yml` + `scripts/upstream-canary.mjs`: weekly, on Ubuntu, Windows and macOS: regenerates every pinned generator version and compares it with the manifest, then checks newer releases; fails when either differs. Shared `scripts/lib/upstream.mjs` also used by `upstream-manifest.mjs`.
  - `release.yml` + `scripts/release-check.mjs`: manual, `main` only, `release` environment approval, npm trusted publishing, then tag + GitHub Release. CHANGELOG.md and docs/RELEASING.md added.
  - `verify-recipes` rejects unknown recipe or package-manager names (exit 2) instead of an empty passing run.
  - Secret scan: the only finding was a fake AWS key in a hook test fixture; it is now built at runtime, and the old commit's finding is listed in `.gitleaksignore`.
  - Owner accepted the `effect` advisory in nestjs-prisma as a known issue (SECURITY.md).
- AGENTS.md policy block (owner decisions 2026-12-13, ADR-021): `add ai-workflows` writes the owner's policy as a `stackjoist-policy` marker block at the top of `AGENTS.md` and tracks only the block, so it works next to the Next.js and Nest CLI `AGENTS.md` instead of conflicting. Edited block → sidecar; broken markers → conflict, nothing written; unedited old whole-file installs migrate.

## Verification (Windows 11, Node 24.22.3, npm 12.2.2, pnpm 12.29.0)

| Check                                                                                                                                                                                                                                        | Result                                                                          |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm check`: typecheck, lint, format, build, 254 tests (incl. 20 release-check tests), pack smoke                                                                                                                                           | PASS                                                                            |
| gitleaks 8.30.1 (checksum verified) over full git history and working tree                                                                                                                                                                   | PASS: no leaks (after the fixture fix; one reviewed fingerprint ignored)        |
| `upstream-canary.mjs` against the registry                                                                                                                                                                                                   | PASS: all three generators up to date; diff path checked with create-vite 9.3.0 |
| `release-check.mjs 0.1.0` offline on the repo                                                                                                                                                                                                | FAIL as expected (package.json 0.0.0, no 0.1.0 CHANGELOG section yet)           |
| `release-check.mjs` online checks (tag and npm version lookups)                                                                                                                                                                              | PASS (read-only)                                                                |
| Workflows: YAML parse (Prettier's YAML parser), every `uses:` is a known SHA pin, no `${{ }}` inputs in `run:`                                                                                                                               | PASS                                                                            |
| actionlint                                                                                                                                                                                                                                   | NOT RUN: not installed                                                          |
| First real GitHub runs of `ci.yml` (push of `25c7ea2` and `8c68a7b`): 4 check jobs (Ubuntu/Windows × Node 22/24) + security                                                                                                                  | PASS                                                                            |
| First GitHub `canary.yml` run (dispatch, 2026-12-13)                                                                                                                                                                                         | PASS                                                                            |
| First GitHub `recipes.yml` run (all recipes): express-mongoose and nestjs-prisma PASS on Linux/Windows/macOS; vite-react PASS on Linux/macOS                                                                                                 | PASS (8 of 12 jobs)                                                             |
| Same run: nextjs FAIL on Linux/macOS (`package.json` hash: create-next-app writes CRLF on Windows, where the manifest was made); nextjs and vite-react FAIL on Windows (jest-dom matchers lost under an 8.3 short temp path)                 | FAIL → fixed, see next row                                                      |
| Fixes: Next.js manifest hashed as LF; templates use `expect.extend(matchers)`. Reproduced the Windows failure locally with a short `TEMP` path, then `verify-recipes` vite-react + nextjs × npm + pnpm under that path                       | PASS (4/4 locally; GitHub re-run below)                                         |
| `recipes.yml` re-run on `a175ac7` (all recipes, Linux/Windows/macOS)                                                                                                                                                                         | PASS (12/12 jobs)                                                               |
| Canary now always checks the pinned output (2026-12-14): local run all "pinned output matches"; with vite-react pinned to 9.3.0 in `dist` it reports `PINNED OUTPUT DIFFERS (changed: package.json, README.md)` + bump candidate and exits 1 | PASS                                                                            |
| Three-OS `canary.yml` on GitHub (`67302e2`, dispatch 2026-12-14): Ubuntu, Windows, macOS                                                                                                                                                     | PASS (exit 0: pinned output matches everywhere, no newer releases differ)       |
| release.yml end to end                                                                                                                                                                                                                       | NOT RUN: needs the owner's npm and GitHub setup (docs/RELEASING.md); no publish |
| AGENTS.md block: unit tests (blocks, engine, add); mutations (insert at bottom, overwrite edited block) fail them                                                                                                                            | PASS                                                                            |
| AGENTS.md block on real projects: generated `nextjs` and `nestjs-prisma` (npm), `add ai-workflows --yes`: all checks PASS, block on top, framework text below byte-identical; `next dev` start keeps it; re-run is "up to date"              | PASS                                                                            |

## Known issues / notes

- Upstream recipes need network access to the npm registry during `create`.
- Early manual runs during P5 executed `next build` before telemetry was disabled for our verification, so Next.js may have sent anonymous telemetry from this machine; `verify-recipes` now sets `NEXT_TELEMETRY_DISABLED=1`.
- `ci-github` does not run E2E tests (P7 candidate).
- NestJS: the Nest CLI's `AGENTS.md` still mentions the removed sample `AppController`/`AppService` (README says so).
- NestJS: `npm audit` advisory in `effect` (Prisma CLI only), waiting for a Prisma 7.x fix.
- Carried over: reviewer subagents can change files through Bash; hooks fail open; add-on removal is manual; owner actions pending (trademark search, domain).

## Next

**v0.1.0 released (2026-12-14).** `create-stackjoist@0.1.0` was published by hand from `7ca5e09` (owner's machine, 2FA security key; no provenance, as expected without trusted publishing). Checked: npm `latest` is `0.1.0`, its `gitHead` is `7ca5e09` and its shasum equals the local `npm pack --dry-run`; `npm create stackjoist@latest -- --version` prints `0.1.0`, and a generated `express-mongoose` project passes its 29 tests. GitHub pre-release `v0.1.0` created on `7ca5e09` with the CHANGELOG notes. npm also lists a `0.0.0-stage` version that npm created itself ("Temporary package placeholder for staged publishing").

**P8 started (2026-12-14):** plan in TASKS.md (owner-approved). T8.1 done: the policy is split into an AGENTS.md core (17,114 bytes in a Next.js project, incl. Next.js blocks) and `docs/ai/policy-reference.md` (ADR-022); `pnpm check` PASS (279 tests); a lost-section mutation fails 8 tests; an existing whole-policy install updates cleanly (all checks PASS). T8.2 done: `add ai-workflows --agents <list>` with recorded, reused targets and an interactive multi-select (shown when there is more than one agent); `pnpm check` PASS (285 tests); a mutation that ignores recorded targets fails a test; built CLI: unknown agent exits 2 with the list of choices.

T8.3 + T8.4 done (ADR-023): `--agents codex` installs the skills in `.agents/skills/` (shared with Antigravity; `name`/`description` only, `$ARGUMENTS` rewritten, `agents/openai.yaml` for the two explicit-only skills), the agents as `.codex/agents/*.toml`, and the hook scripts in `.codex/hooks/` merged into `.codex/hooks.json`. In Codex mode the guards turn `ask` into `deny` with a reason and read `apply_patch` paths and added lines. Checks: `pnpm check` PASS (304 tests); mutations (drop the missing-agent check; rename the PreToolUse event) fail 1 and 4 tests; built CLI `add ai-workflows --agents claude-code,codex --yes` in a scratch git project: 55 files, all 7 checks PASS; Python `tomllib` parses all 6 TOML agents; the hooks.json command, run from a subfolder in bash and in PowerShell, denies `git push`. NOT RUN: inside a real Codex session (Codex is not installed here; T8.6 owner checklist).

Next: T8.5, the Antigravity adapter. Release: add the npm trusted publisher shortly before the next release (it expires if unused for 2 days; tick "npm publish"), then release through `release.yml`.
