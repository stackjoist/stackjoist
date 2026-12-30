# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). Before a release, the `Unreleased` section is renamed to `## [x.y.z] - YYYY-MM-DD` (see [docs/RELEASING.md](docs/RELEASING.md)).

## [Unreleased]

### Fixed

- `ai-workflows` for Claude Code on Windows: the command guard and the approval rules now also cover Claude Code's `PowerShell` tool; before, only its `Bash` tool was checked, so for example `git push` through PowerShell was not. The guard also recognises `iwr … | iex` and `Remove-Item -Recurse` outside the project. Run `add ai-workflows` again to update.

## [0.2.2] - 2026-12-30

### Fixed

- `ai-workflows` for Codex on Windows: the hooks now run. Codex starts them through `cmd.exe`, which could not read the hook commands, so since 0.2.0 the guards and the handoff text did nothing there. Run `add ai-workflows` again, then approve the changed hooks in Codex (CLI: `/hooks`; VS Code extension: Settings > Hooks; on Windows approve them in each one you use).
- `ai-workflows`: the command guard now also blocks the usual shell ways of writing `.env` files (redirects, `tee`, `cp`, `rm`, `Set-Content`, `New-Item`, ...) in Claude Code and Codex; before, only file edits were blocked. This includes `cp .env.example .env`, which you now run yourself. Reading `.env` and changing `.env.example` still work.

### Changed (templates)

- `nestjs-prisma`: @nestjs/cli 12.1.0 (was 12.0.15) with @nestjs/schematics 12.1.0 (was 12.0.17). New projects use Vitest 5 (was 4), which does not support Node 25, so `engines` is now `^22.12.0 || ^24.0.0 || >=26.0.0`.

## [0.2.1] - 2026-12-23

### Fixed

- `nestjs-prisma`: creating a project works again. The Nest CLI takes its template files from `@nestjs/schematics`, which was not pinned; its 12.1.0 release changed `package.json`, so generation stopped with "produced different files". Both packages are now pinned, and this step always runs through npm, also with `--pm pnpm`.
- `add`: a `.stackjoist-new` file that already holds the new version is no longer rewritten (and backed up) on every run; re-runs report up to date until the add-on's version of that file changes.

### Changed (templates)

- `vite-react`: create-vite 9.4.2 (was 9.4.1); its newer ranges are kept: typescript ~7.1.2, vite ^8.4.5, oxlint ^1.98.0, @types/react ^19.3.4.

## [0.2.0] - 2026-12-21

### Changed (templates)

- `vite-react`: create-vite 9.4.1 (was 9.4.0); its newer ranges are kept: vite ^8.4.3, @vitejs/plugin-react ^6.3.1, oxlint ^1.97.0, @types/node ^26.6.12, @types/react ^19.3.3.
- `nextjs`: create-next-app 16.5.3 (was 16.5.1), with next and eslint-config-next 16.5.3.

### Added

- `stackjoist add ai-workflows --agents <list>`: choose the coding agents to install for; the choice is recorded in `.stackjoist/state.json` and reused on re-runs.
- `add ai-workflows --agents codex`: OpenAI Codex support. Installs the skills in `.agents/skills/` (shared with Antigravity), the agents as `.codex/agents/*.toml`, and the hook guards in `.codex/hooks.json`; in Codex the guards block risky commands with a reason instead of asking, and understand `apply_patch` edits.
- `add ai-workflows --agents antigravity`: Google Antigravity support. Installs the shared skills in `.agents/skills/` and the agents as `.agents/agents/*.md` with Antigravity's tool names; no hooks yet.
- `add ai-workflows`: a 12th skill, `ui-ux-design`, for designing user-facing UI (flow, layout, spacing, typography, theme tokens, components, states, accessibility, microcopy) before `ui-verify` checks it. The implementer agent and `orchestrate` point to it for UI work.

### Changed

- `add ai-workflows` is now version 0.2.0. Re-running it on a 0.1.0 install updates the files you have not edited and writes a `.stackjoist-new` file next to any you have.
- `add ai-workflows`: the policy in `AGENTS.md` is now a shorter core (about 15 KB), and policy sections 3, 4, 7, 8, 9 and 11 move verbatim to `docs/ai/policy-reference.md`, so Codex (32 KiB limit) and Antigravity (24,000 bytes per file) load all of it. Re-running the add-on updates existing installs.

## [0.1.0] - 2026-12-14

First public version.

### Added

- `create-stackjoist` / `stackjoist create`: generates a project from a template into a staging directory, installs dependencies with npm or pnpm, and runs `git init`; never writes outside the target, never overwrites, and leaves nothing behind on failure or cancel. `--dry-run`, `--yes`, `--json`, `--no-install`, `--no-git`.
- Templates, each verified with npm and pnpm:
  - `express-mongoose`: Express 5 + MongoDB (Mongoose 9) API with Zod validation and tests on an in-memory MongoDB.
  - `nestjs-prisma`: NestJS 12 + PostgreSQL (Prisma 7) API; e2e tests on a throwaway PostgreSQL without Docker.
  - `vite-react`: Vite + React + TypeScript + Tailwind CSS with light/dark/system themes, Vitest and Playwright + axe.
  - `nextjs`: Next.js App Router + TypeScript + Tailwind CSS with the same theme and test setup.
- Upstream-based templates run the official generator at a pinned version and refuse to continue when its output differs from the tested one.
- `stackjoist add ai-workflows`: Claude Code skills, subagents and safety hooks, with preview, conflict handling, backups and hash-tracked updates. The policy goes into a marked block in `AGENTS.md`, so it lives side by side with what Next.js, the Nest CLI or you write there.
- `stackjoist add ci-github`: a GitHub Actions workflow with actions pinned to commit SHAs.
- `stackjoist list`, `stackjoist doctor`.

### Known issues

- `nestjs-prisma`: `npm audit` reports GHSA-7589-6fvf-x4pw in `effect`, used only by the Prisma CLI (see docs/SECURITY.md).
