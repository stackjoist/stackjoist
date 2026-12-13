# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/). Before a release, the `Unreleased` section is renamed to `## [x.y.z] - YYYY-MM-DD` (see [docs/RELEASING.md](docs/RELEASING.md)).

## [Unreleased]

First public version (planned as 0.1.0).

### Added

- `create-stackjoist` / `stackjoist create`: generates a project from a template into a staging directory, installs dependencies with npm or pnpm, and runs `git init`; never writes outside the target, never overwrites, and leaves nothing behind on failure or cancel. `--dry-run`, `--yes`, `--json`, `--no-install`, `--no-git`.
- Templates, each verified with npm and pnpm:
  - `express-mongoose`: Express 5 + MongoDB (Mongoose 9) API with Zod validation and tests on an in-memory MongoDB.
  - `nestjs-prisma`: NestJS 12 + PostgreSQL (Prisma 7) API; e2e tests on a throwaway PostgreSQL without Docker.
  - `vite-react`: Vite + React + TypeScript + Tailwind CSS with light/dark/system themes, Vitest and Playwright + axe.
  - `nextjs`: Next.js App Router + TypeScript + Tailwind CSS with the same theme and test setup.
- Upstream-based templates run the official generator at a pinned version and refuse to continue when its output differs from the tested one.
- `stackjoist add ai-workflows`: Claude Code skills, subagents and safety hooks, with preview, conflict handling, backups and hash-tracked updates.
- `stackjoist add ci-github`: a GitHub Actions workflow with actions pinned to commit SHAs.
- `stackjoist list`, `stackjoist doctor`.

### Known issues

- `add ai-workflows` reports `AGENTS.md` as a conflict in Next.js and NestJS projects, whose generators write their own `AGENTS.md`.
- `nestjs-prisma`: `npm audit` reports GHSA-7589-6fvf-x4pw in `effect`, used only by the Prisma CLI (see docs/SECURITY.md).
