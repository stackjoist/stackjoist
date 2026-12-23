# Development

## Requirements

- Node.js ≥ 22.12 (developed on 24.22.3)
- pnpm 12 (`packageManager` field pins `pnpm@12.29.0`)
- Git

## Setup

```bash
pnpm install
```

## Commands

All verified on Windows 11, Node 24.22.3, pnpm 12.29.0 (2026-12-12).

| Command                                                                     | What it does                                                                                                                                                                         |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm typecheck`                                                            | `tsc --noEmit` over `src`, `test` and configs                                                                                                                                        |
| `pnpm lint`                                                                 | ESLint (type-checked rules, layering rule, no `shell: true`)                                                                                                                         |
| `pnpm format` / `pnpm format:check`                                         | Prettier write / check                                                                                                                                                               |
| `pnpm build`                                                                | Clean `dist/`, compile `src` with `tsconfig.build.json` (fails on type errors)                                                                                                       |
| `pnpm test`                                                                 | All Vitest tests (CLI tests need a prior build)                                                                                                                                      |
| `pnpm test:unit`                                                            | Unit tests only                                                                                                                                                                      |
| `pnpm test:cli`                                                             | Build, then run the built CLI as a child process                                                                                                                                     |
| `pnpm test:pack`                                                            | Build, `npm pack`, inspect tarball, install it in a temp dir, run both bins                                                                                                          |
| `pnpm check`                                                                | Everything above in sequence                                                                                                                                                         |
| `pnpm test:recipes [--recipe <id>] [--pm npm\|pnpm] [--keep]`               | Generate each recipe with the built CLI, install for real and run its verify steps (network; UI recipes download Chromium)                                                           |
| `pnpm build && node scripts/upstream-manifest.mjs <id> [--version x.y.z]`   | Print the sha256 manifest of a recipe's pinned upstream generator, for a deliberate version bump (ADR-016)                                                                           |
| `pnpm build && node scripts/upstream-canary.mjs`                            | For each pinned generator: does the pinned version still write the manifest's files on this OS, and does a newer release write different files? Exit 1 when either differs (network) |
| `node scripts/release-check.mjs <version> [--offline] [--notes-out <file>]` | Pre-release checks: version, CHANGELOG section, tag and npm version not taken yet. See [RELEASING.md](RELEASING.md)                                                                  |

Run the local build directly: `node dist/cli/index.js --help`.

## Continuous integration

| Workflow                        | When                              | What                                                                                                                                                 |
| ------------------------------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`      | every push to `main` and every PR | `pnpm check` on Ubuntu and Windows × Node 22 and 24; `pnpm audit --prod`; gitleaks CLI over the full git history                                     |
| `.github/workflows/recipes.yml` | nightly, or manually (one recipe) | `verify-recipes` for every recipe with npm and pnpm on Ubuntu (real PostgreSQL service, Docker Compose check), Windows and macOS (one job at a time) |
| `.github/workflows/canary.yml`  | weekly, or manually               | `upstream-canary` on Ubuntu, Windows and macOS: pinned output vs. manifests, and newer releases of the pinned generators                             |
| `.github/workflows/release.yml` | manually only, owner approval     | release checks, `pnpm check`, npm publish with trusted publishing, then tag + GitHub Release. See [RELEASING.md](RELEASING.md)                       |

Actions are pinned to full commit SHAs. Secret scanning uses the gitleaks CLI (MIT) at a fixed version with a checksum check; reviewed false positives go in `.gitleaksignore` with a reason.

### Bumping a pinned generator

1. `pnpm build && node scripts/upstream-manifest.mjs <id> --version <new>` and compare with `src/recipes/<id>/upstream.ts`. For a generator with `pinned` packages (nestjs-prisma), add `--pin @nestjs/schematics@<new>`.
2. Review every changed upstream file against the overlay in `assets/templates/<id>/`.
3. Update the version and manifest, run `pnpm check` and `pnpm test:recipes --recipe <id>`, and update docs/COMPATIBILITY.md.

A generator whose dependencies write project files must pin them in `pinned` (check `npm view <generator> dependencies`). The manifest and canary scripts use an empty npm cache; `verify-recipes` uses yours, which can hide a changed dependency, so set `npm_config_cache` to an empty folder when you need what a new user gets.

## Conventions

- ESM only; relative imports end in `.js`.
- Layering: `cli → commands → (recipes | addons | verify) → core` (ESLint-enforced). See [ARCHITECTURE.md](ARCHITECTURE.md).
- Commands receive a `CommandContext` (cwd, env, output, runner, prompter, signal) so they can be tested without a terminal or real processes.
- External programs only through `ProcessRunner` with argument arrays.
- User-facing errors are `StackJoistError` subclasses with an exit code and a hint.
- Conventional Commits.
