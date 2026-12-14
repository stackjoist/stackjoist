# Architecture

Describes the **current** architecture. Sections marked _(planned, Pn)_ are approved designs not yet implemented.

## Shape

A single npm package (`create-stackjoist`), ESM-only, built with plain `tsc` to `dist/`. Two executables:

- `create-stackjoist` → scaffolding (`npm create stackjoist@latest`, `pnpm create stackjoist`)
- `stackjoist` → `list`, `doctor`, `add`

Both point at the same entry and accept the same subcommands, so `npx create-stackjoist doctor` works without a global install. Rationale in DECISIONS ADR-009.

## Module layout and import direction

```text
src/
  cli/        commander wiring, help text, exit codes (thin)
  commands/   create, list, doctor, add (orchestration only)
  core/       errors, logger, plan, fs-safe, exec, pm, project, state, names
  recipes/    registry (empty) + types; one folder per recipe from P2 on
  addons/     engine, registry, ai-workflows/, ci-github/
  verify/     runs verify steps, collects results
assets/
  templates/<recipe>/   owned template files
  ai/                   AI workflow assets + workflow.json
```

Allowed imports: `cli → commands → (recipes | addons | verify) → core`. `core` imports nothing above it; recipes and add-ons never import each other. Enforced with an ESLint `no-restricted-imports` rule.

## Core concepts

- **Plan.** Every mutating command first builds a `Plan` (ordered operations) with no side effects. `--dry-run` prints it; the executor applies it. Operations: `write` (create a new file, or with `replace` an existing one), `run` (a program, no shell), `expect-tree` (a directory must contain exactly the listed files with the listed sha256), `hoist` (move a directory's entries to the root, never over existing ones) and `remove` (delete an existing file and the directories it leaves empty). All paths are resolved inside the root and never through symlinks.
- **Staging + atomic finalize.** New projects are generated into a fresh sibling directory `.<name>.stackjoist-<random>` on the same volume, then renamed to the target. On failure or cancellation only that staging directory (verified by a marker file) is removed.
- **Install after finalize.** Dependency installation runs in the final target, not in staging, because pnpm can create links with absolute paths that a rename would break. A failed install keeps the generated files and prints the exact recovery command.
- **Process execution.** All external commands go through `core/exec.ts` (execa, argument arrays, `shell: false`, timeouts, abort on cancel).
- **Package managers.** `core/pm.ts` maps npm/pnpm to install/run/exec commands; detects Yarn/Bun and reports them as unsupported.
- **Errors.** Typed errors map to stable exit codes; user-facing messages include a recovery hint.

## Recipe system

`Recipe { id, title, description, packageManagers, plan(ctx), nextSteps(ctx), verify }`. Two strategies exist, both expressed only through the plan:

- **Template** (`express-mongoose`): first-party files from `assets/templates/<id>/` plus a `package.json` generated in code (ADR-012).
- **Upstream + overlay** (`vite-react`, `nextjs`, `nestjs-prisma`; shared helpers in `src/recipes/upstream.ts`): the generator runs at an exact pinned version, without install or git, into a subdirectory of the staging directory; its output (converted to LF first when the generator writes platform line endings, `normalize-eol`) must match the sha256 manifest in `src/recipes/<id>/upstream.ts` exactly; then it is hoisted to the root and overlay files from `assets/templates/<id>/` replace, add or remove whole files (ADR-016). _(planned, P7)_ A scheduled CI canary regenerates against newer upstream versions.

## Add-on system

An add-on declares `ManagedFile`s (owned entirely, hash-tracked) and `MergedFile`s (an idempotent edit of a user-owned file such as `.claude/settings.json`). The engine (`src/addons/engine.ts`) plans one action per file: create, update (managed and unedited), merge, unchanged, adopt (identical file now tracked), sidecar (managed but user-edited: new version written as `<file>.stackjoist-new`) or conflict (unmanaged differing file, or a merge that cannot be done). `add` previews the plan; conflicts block `--yes`; every replaced file is backed up to `.stackjoist/backups/<timestamp>/` (git-ignored); state lives in `.stackjoist/state.json`. After applying, the add-on verifies the files on disk. Removal is not implemented.

## AI workflow

Neutral assets in `assets/ai/` (versioned by `workflow.json`). The `ai-workflows` add-on writes the policy as a marker block in `AGENTS.md` (ADR-021) plus `docs/ai/policy-reference.md` (ADR-022), then runs one adapter per agent chosen with `--agents` (ADR-023): Claude Code (`.claude/`, merged `CLAUDE.md` and `.claude/settings.json`), Codex (`codex.ts`: `.codex/agents/*.toml`, hooks in `.codex/hooks.json`) and Antigravity (`antigravity.ts`: `.agents/agents/`); Codex and Antigravity share `.agents/skills/` (`shared.ts`). Each adapter has its own checks next to the structural validators in `src/addons/ai-workflows/validate.ts`. Details: [AI-WORKFLOWS.md](AI-WORKFLOWS.md).
