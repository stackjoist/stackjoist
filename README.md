# StackJoist

[![npm version](https://img.shields.io/npm/v/create-stackjoist)](https://www.npmjs.com/package/create-stackjoist)
[![CI](https://github.com/stackjoist/stackjoist/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/stackjoist/stackjoist/actions/workflows/ci.yml)
[![Recipes](https://github.com/stackjoist/stackjoist/actions/workflows/recipes.yml/badge.svg?branch=main)](https://github.com/stackjoist/stackjoist/actions/workflows/recipes.yml)
[![Node](https://img.shields.io/node/v/create-stackjoist)](package.json)
[![License: MIT](https://img.shields.io/npm/l/create-stackjoist)](LICENSE)

Scaffold verified TypeScript projects, add capabilities to existing ones, and install a versioned AI development workflow for coding agents.

> **Status: early development (published on npm as `create-stackjoist`).** Commands and generated files may still change between minor versions. See [CHANGELOG.md](CHANGELOG.md) and [docs/PROGRESS.md](docs/PROGRESS.md).

## Requirements

- Node.js 22.12 or newer
- npm or pnpm (Yarn and Bun are not supported yet)
- git (optional; used to initialise the new repository)
- Network access to the npm registry while creating a project

Check your machine with:

```bash
npx create-stackjoist@latest doctor
```

## Quick start

```bash
npm create stackjoist@latest my-app
# or
pnpm create stackjoist my-app
```

StackJoist asks for anything you did not pass (project name, template, package manager), then creates the project, installs dependencies and runs `git init`. It prints the next steps for the template you chose, for example:

```bash
cd my-app
npm run dev
npm test
```

Without prompts (for scripts and CI):

```bash
npx create-stackjoist@latest my-api --template express-mongoose --pm pnpm --yes
```

Preview without writing anything:

```bash
npx create-stackjoist@latest my-app --template nextjs --dry-run
```

## Templates

| Id                 | What you get                                                                                                                 | Needs to run                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `express-mongoose` | REST API: Express 5, MongoDB with Mongoose 9, Zod validation, structured logging, Vitest + Supertest                         | MongoDB for `dev` (`docker compose up -d` or your own `MONGODB_URI`); tests use an in-memory MongoDB |
| `nestjs-prisma`    | REST API: NestJS 12 (official Nest CLI 12.1.0, ESM), PostgreSQL with Prisma 7, Zod validation, Vitest + Supertest            | PostgreSQL for `start:dev` (`docker compose up -d` or your own `DATABASE_URL`)                       |
| `vite-react`       | Single-page app: official `create-vite` 9.4.2 (react-ts), Tailwind CSS 4, light/dark/system themes, Vitest, Playwright + axe | Nothing extra; `e2e:install` once for the browser tests                                              |
| `nextjs`           | Next.js App Router: official `create-next-app` 16.5.3, Tailwind CSS 4, light/dark/system themes, Vitest, Playwright + axe    | Nothing extra; `e2e:install` once for the browser tests                                              |

Every template is verified with npm and pnpm: install, typecheck, lint, format check, tests and build all pass on a freshly generated project. `vite-react`, `nextjs` and `nestjs-prisma` start from their official generators at the pinned versions above; a weekly job checks that those generators still produce the same files.

For the API templates, copy `.env.example` to `.env` before `dev`. Never commit `.env`.

## `create` options

| Option                | Meaning                                                                       |
| --------------------- | ----------------------------------------------------------------------------- |
| `[name]`              | Project name (also the folder name unless `--dir` is given)                   |
| `-t, --template <id>` | Template id (see `list`)                                                      |
| `--pm <npm\|pnpm>`    | Package manager                                                               |
| `--dir <path>`        | Folder to create the project in (default `./<name>`); must be empty or absent |
| `--no-install`        | Skip installing dependencies                                                  |
| `--no-git`            | Skip `git init`                                                               |
| `-y, --yes`           | Never prompt; fail if a required option is missing                            |
| `--dry-run`           | Show the plan and write nothing                                               |
| `--json`              | Machine-readable output                                                       |
| `--debug`             | Show stack traces                                                             |

## Add capabilities to an existing project

Run `add` inside the project folder (or pass `--dir <path>`):

```bash
npx create-stackjoist@latest list                     # templates and add-ons
npx create-stackjoist@latest add ai-workflows --dry-run
npx create-stackjoist@latest add ai-workflows
```

`add` shows every file it will create, update or merge and asks before writing. `--yes` applies without asking but refuses if any file conflicts. `--dry-run` and `--json` work as for `create`.

### `ai-workflows`: a development workflow for coding agents

Installs the same engineering policy, 12 skills and 6 subagents for the coding agents you choose:

```bash
npx create-stackjoist@latest add ai-workflows --agents claude-code
npx create-stackjoist@latest add ai-workflows --agents codex
npx create-stackjoist@latest add ai-workflows --agents claude-code,codex,antigravity
```

Without `--agents`, a first run asks which agents to install for (`--yes` picks `claude-code`), and later runs reuse the agents recorded in `.stackjoist/state.json`.

| Agent              | `--agents`    | Files                                                                                                              | After installing                                                                             |
| ------------------ | ------------- | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| every agent        |               | `AGENTS.md` (policy block), `docs/ai/policy-reference.md`, `.stackjoist/state.json`                                | Commit them                                                                                  |
| Claude Code        | `claude-code` | `CLAUDE.md` (imports `AGENTS.md`), `.claude/skills/`, `.claude/agents/`, `.claude/hooks/`, `.claude/settings.json` | Restart Claude Code; try `/orchestrate <task>`                                               |
| OpenAI Codex       | `codex`       | `.agents/skills/`, `.codex/agents/*.toml`, `.codex/hooks/`, `.codex/hooks.json`                                    | Trust the project, then approve the StackJoist hooks (see below); call skills with `$<name>` |
| Google Antigravity | `antigravity` | `.agents/skills/`, `.agents/agents/*.md` (no hooks yet)                                                            | Open the project; call skills with `/<name>`                                                 |

What the workflow contains:

- **Policy:** the rules every agent follows (plan first, small changes, verify every claim, report checks as PASS / FAIL / NOT RUN / BLOCKED, ask before risky actions). It goes in a marked block at the top of `AGENTS.md`; anything else in that file, such as Next.js or Nest CLI notes, is left alone.
- **Skills:** `repo-discovery`, `plan-task`, `tdd`, `debug-root-cause`, `api-endpoint`, `db-change`, `ui-ux-design`, `ui-verify`, `security-review`, `verify-and-handoff`, `release-prep` and `orchestrate`.
- **Subagents:** `planner`, `implementer`, `test-engineer`, `code-reviewer`, `security-reviewer`, `ui-reviewer`.
- **Safety hooks** (Claude Code, including its PowerShell tool, and Codex): ask before (Claude Code) or block (Codex) pushes, publishes, hard resets, destructive database or Docker commands and `curl | sh`; refuse edits to `.env` files and common shell commands that write them (`.env.example` stays editable), and ask about (Claude Code) or block (Codex) new content that looks like a private key or token. Hooks are a safety net, not a guarantee.

**Codex runs the hooks only after you approve them.** Until then it skips them, and the guards do nothing:

- Codex CLI: open `/hooks` and trust the three StackJoist hooks.
- Codex VS Code extension: choose **Review hooks** at the message box, or open Settings > Hooks.
- On Windows, approve them in each of the two that you use; one approval does not cover the other.
- To check, ask Codex in a new chat to run `git push` in a project without a remote: it should report that the StackJoist guard blocked it.

Versions 0.2.0 and 0.2.1 installed Codex hooks that do not run on Windows. Run `npx create-stackjoist@latest add ai-workflows` again in those projects and approve the changed hooks.

Each agent works differently, so some limits apply (for example, Codex and Antigravity reviewers are read-only by instruction only). The full list of files, limits and manual checks for each agent is in [docs/AI-WORKFLOWS.md](docs/AI-WORKFLOWS.md).

### `ci-github`: GitHub Actions CI

```bash
npx create-stackjoist@latest add ci-github
```

Writes `.github/workflows/ci.yml`. It installs dependencies from the lockfile and runs the scripts your `package.json` has out of `typecheck`, `lint`, `format:check`, `test` and `build`. It needs exactly one lockfile (npm or pnpm) committed and at least one of those scripts. Commit the file and push to see it run in the Actions tab.

### Updating and your own changes

- Run the same `add` command again to update. If nothing changed, it says the add-on is up to date.
- StackJoist never overwrites files you edited. If you changed a file it installed, the new version is written next to it as `<file>.stackjoist-new` for you to merge. Until the add-on's version of that file changes again, re-runs leave the `.stackjoist-new` file alone and report up to date.
- A file StackJoist did not create in a place it wants to write is a conflict: `--yes` stops, and interactively you can choose to get the new version as `<file>.stackjoist-new`.
- Files it replaces or merges are backed up in `.stackjoist/backups/` (git-ignored).
- Removing an add-on is manual: delete the files listed in `.stackjoist/state.json`.

## Exit codes

| Code  | Meaning                                                                                   |
| ----- | ----------------------------------------------------------------------------------------- |
| `0`   | Success                                                                                   |
| `1`   | Unexpected error                                                                          |
| `2`   | Invalid usage (unknown option, template, add-on or agent)                                 |
| `3`   | Failed precondition (for example, a non-empty target folder, or a conflict under `--yes`) |
| `4`   | An external tool failed (package manager, generator, git)                                 |
| `130` | Cancelled                                                                                 |

## Safety

StackJoist never writes outside the target folder, never overwrites existing files, and removes only its own temporary folder when generation fails. Commands run without a shell. StackJoist itself makes no network requests and sends no telemetry; the package manager and the official generators it runs download packages from the npm registry. Details: [docs/SECURITY.md](docs/SECURITY.md).

## Development

See [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## License

[MIT](LICENSE) © Khaled Siddique
