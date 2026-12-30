# AI Workflows

Status: **implemented for Claude Code, OpenAI Codex and Google Antigravity** (P3, P8; workflow version 0.2.2). The manual checklist passed in Antigravity on 2026-12-30, except the hook input (step 4, not run); the Codex checklist passed the same day in the VS Code extension on Windows (T8.6).

```bash
npx create-stackjoist add ai-workflows --dry-run   # preview
npx create-stackjoist add ai-workflows             # apply (asks first)
npx create-stackjoist add ai-workflows --agents claude-code --yes
```

`--agents` picks the coding agents (comma-separated). Without it, a re-run uses the agents recorded in `.stackjoist/state.json`; a first run asks when there is more than one choice, and `--yes` installs for `claude-code`. The agents are `claude-code`, `codex` (OpenAI Codex) and `antigravity` (Google Antigravity) (ADR-023). Choosing fewer agents later does not remove files installed for the others.

## Platform facts this relies on

From the Claude Code docs ([skills](https://code.claude.com/docs/en/skills), [subagents](https://code.claude.com/docs/en/sub-agents), [hooks](https://code.claude.com/docs/en/hooks), [permissions](https://code.claude.com/docs/en/permissions)), checked 2026-10-26:

- Skills: `.claude/skills/<name>/SKILL.md`; frontmatter starts on line 1; `description` + `when_to_use` truncated at 1,536 chars; `disable-model-invocation: true` for side-effecting workflows; supporting files load on demand; keep `SKILL.md` under 500 lines; **unknown frontmatter fields are silently ignored**.
- Subagents: `.claude/agents/*.md`; `name` (no `:`, no leading `-`) and `description` required; `tools` is an enforced allowlist.
- Hooks: configured in `.claude/settings.json`. Exec form (`"command": "node"` + `args`) runs without a shell on every OS, and Claude Code substitutes `${CLAUDE_PROJECT_DIR}` in `args`. `PreToolUse` can return `permissionDecision` `ask` or `deny`. Hooks are best-effort; a hook that fails does not block.
- Permissions: rules are evaluated deny → ask → allow; an `ask` rule prompts even when an allow rule also matches. Bash rules use the space form, e.g. `Bash(git push *)`. The `PowerShell` tool (on by default on Windows for claude.ai and Console accounts) is separate: a `Bash` matcher or `Bash(...)` rule does not cover it, and its rules use the same form, `PowerShell(git push *)` ([tools](https://code.claude.com/docs/en/tools-reference), checked 2026-12-30).

## What gets installed

| Path                                          | Kind    | Notes                                                                                                                                                                                                                                                                                                      |
| --------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AGENTS.md`                                   | block   | Owner policy, verbatim, inside `<!-- BEGIN:stackjoist-policy -->` … `<!-- END:stackjoist-policy -->` at the top: the header and sections 0, 1, 2, 5, 6, 10, 12–15, plus a one-line pointer for each moved section; text outside the markers (yours, Next.js, Nest CLI) is never changed (ADR-021, ADR-022) |
| `docs/ai/policy-reference.md`                 | managed | Policy sections 3, 4, 7, 8, 9 and 11, verbatim (ADR-022)                                                                                                                                                                                                                                                   |
| `CLAUDE.md`                                   | merged  | Adds the line `@AGENTS.md` if missing; other content untouched                                                                                                                                                                                                                                             |
| `.claude/skills/*/SKILL.md` (+ `references/`) | managed | 12 skills                                                                                                                                                                                                                                                                                                  |
| `.claude/agents/*.md`                         | managed | 6 subagents                                                                                                                                                                                                                                                                                                |
| `.claude/hooks/stackjoist-*.mjs`              | managed | 3 Node hook scripts                                                                                                                                                                                                                                                                                        |
| `.claude/settings.json`                       | merged  | Adds 3 hook groups and 14 `permissions.ask` rules; replaces only its own previous hooks; never adds `allow` rules or permission modes                                                                                                                                                                      |
| `.stackjoist/state.json`                      | state   | Add-on versions and the hash of every managed file; commit it                                                                                                                                                                                                                                              |
| `.stackjoist/backups/`                        | local   | Copies of files replaced or merged; git-ignored                                                                                                                                                                                                                                                            |

Managed files you edit are never overwritten: on update, the new version is written as `<file>.stackjoist-new`. The same applies to the policy block in `AGENTS.md`: edit outside the markers freely; if you edit inside them, updates go to `AGENTS.md.stackjoist-new`. A `.stackjoist-new` file that already holds the new version is not written again, so re-runs report up to date while you merge. Broken markers (one missing, or two blocks) are a conflict and nothing is written. An existing file StackJoist did not create in a managed location (for example your own `.claude/agents/planner.md`) is a conflict: `--yes` refuses, and interactively you can confirm to get the new version as a `.stackjoist-new` file to merge yourself.

## Skills

| Skill                | Purpose                                                                                                                   | Who can start it                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| `repo-discovery`     | Inspect instructions, git state, scripts and conventions before changing anything                                         | Claude or you                    |
| `plan-task`          | Requirements → small tasks with checkable acceptance criteria and a `docs/TASKS.md` entry                                 | Claude or you                    |
| `tdd`                | Red → green → refactor; regression test first for bugs                                                                    | Claude or you                    |
| `debug-root-cause`   | Reproduce, isolate, fix; CI triage; stop after 3 attempts                                                                 | Claude or you                    |
| `api-endpoint`       | Endpoint with validation, authz, error shape, tests (`references/express.md`, `references/nestjs.md`)                     | Claude or you                    |
| `db-change`          | Schema, migration, index and query review (`references/prisma.md`, `references/mongoose.md`)                              | Claude or you                    |
| `ui-verify`          | Breakpoints, UI states, themes, keyboard and accessibility; NOT RUN when no browser tool exists                           | Claude or you                    |
| `ui-ux-design`       | Design UI before and while building: flow, layout, spacing, typography, theme tokens, components, states, a11y, microcopy | Claude or you                    |
| `security-review`    | Trust boundaries, authz, injection, secrets, abuse, dependency audit                                                      | Claude or you                    |
| `verify-and-handoff` | Real checks with PASS/FAIL/NOT RUN/BLOCKED, diff review, TASKS/PROGRESS update                                            | Claude or you                    |
| `release-prep`       | Changelog, verification, `npm pack` inspection, clean install; never publishes                                            | You only (`/release-prep`)       |
| `orchestrate`        | Routes a task to the subagents it needs                                                                                   | You only (`/orchestrate <task>`) |

No skill uses `allowed-tools`, so no skill pre-approves anything.

## Subagents

| Agent                                   | Tools (enforced)                    | Edits files                               |
| --------------------------------------- | ----------------------------------- | ----------------------------------------- |
| `planner` (includes the architect role) | Read, Grep, Glob, WebFetch          | no                                        |
| `implementer`                           | Read, Edit, Write, Grep, Glob, Bash | source files                              |
| `test-engineer`                         | Read, Edit, Write, Grep, Glob, Bash | test files (by instruction, not enforced) |
| `code-reviewer`                         | Read, Grep, Glob, Bash              | no edit tools                             |
| `security-reviewer`                     | Read, Grep, Glob, Bash              | no edit tools                             |
| `ui-reviewer`                           | Read, Grep, Glob, Bash              | no edit tools                             |

Reviewers have no Edit/Write tools, but Bash could still change files; their instructions limit Bash to read-only commands and checks. No agent has the `Agent` tool, so agents cannot spawn more agents.

Routing (`orchestrate`): S → implementer + verify; M → planner → implementer → test-engineer → code-reviewer; L or sensitive → + security-reviewer; UI changes → + ui-reviewer. One writer at a time; only reviewers run in parallel; at most 3 fix cycles, then the human decides.

## Hooks

| Hook                           | Event / matcher                                     | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stackjoist-bash-guard.mjs`    | PreToolUse / `Bash\|PowerShell`                     | `ask` before push, force-push, `reset --hard`, `clean -f`, discarding all changes, amend, branch -D, publish/unpublish, Prisma reset or data-loss flags, DROP/TRUNCATE, Docker volume deletion, kubectl/terraform/helm changes, `curl … \| sh`, recursive delete outside the project, and PowerShell's `iwr … \| iex` and `Remove-Item -Recurse`; `deny` shell commands that write `.env`, `.env.local`, … (best effort; reading is allowed) |
| `stackjoist-file-guard.mjs`    | PreToolUse / `Edit\|Write\|MultiEdit\|NotebookEdit` | `deny` edits to `.env`, `.env.local`, … (templates such as `.env.example` allowed); `ask` when new content looks like a private key or token                                                                                                                                                                                                                                                                                                 |
| `stackjoist-session-start.mjs` | SessionStart                                        | Prints the "Next" section of `docs/PROGRESS.md`                                                                                                                                                                                                                                                                                                                                                                                              |

All hooks fail open on malformed input (they never block work by crashing); the `permissions.ask` rules are the dependable control.

## How it is verified

| Check                                                                                                                                                                | Automated | Where                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------ |
| Frontmatter schema (fields, names, 1,536-char cap, unknown fields, no `allowed-tools`)                                                                               | yes       | `test/unit/ai-workflows.test.ts` and after every `add` |
| Reference links inside skills resolve                                                                                                                                | yes       | same                                                   |
| `AGENTS.md` shipped byte-for-byte; split into core + reference loses nothing and stays under 20,000 bytes; required policy text present                              | yes       | same                                                   |
| Read-only agents have no edit tools; no agent can spawn agents                                                                                                       | yes       | same                                                   |
| Settings merge preserves user keys, is idempotent, never adds allow rules                                                                                            | yes       | same                                                   |
| Installer on fixture projects (fresh, existing CLAUDE.md, existing AGENTS.md block merge, edited block, broken markers, conflict, invalid settings, decline, re-run) | yes       | `test/unit/add.test.ts`                                |
| Hook scripts with real stdin JSON                                                                                                                                    | yes       | `test/unit/hooks.test.ts`                              |
| Install from the packed tarball                                                                                                                                      | yes       | `scripts/pack-smoke.mjs`                               |
| Skills and agents behave well inside Claude Code                                                                                                                     | **no**    | manual checklist below                                 |

## OpenAI Codex (`--agents codex`)

From the Codex docs ([skills](https://learn.chatgpt.com/docs/build-skills), [custom agents](https://learn.chatgpt.com/docs/agent-configuration/subagents), [hooks](https://learn.chatgpt.com/docs/hooks)), checked 2026-12-14: skills in `.agents/skills/<name>/SKILL.md` with `name` and `description`, optional `agents/openai.yaml`; custom agents as TOML in `.codex/agents/` (`name`, `description`, `developer_instructions`; no tool list); hooks in `.codex/hooks.json`, only in trusted projects and only after you approve each one in `/hooks`; a PreToolUse hook blocks with `deny` or exit 2, and `ask` is not supported. AGENTS.md is read as usual (ADR-022 keeps it under Codex's 32 KiB limit).

| Path                                                           | Kind     | Notes                                                                                                                                                        |
| -------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `AGENTS.md`, `docs/ai/policy-reference.md`                     | as above | Shared by every agent                                                                                                                                        |
| `.agents/skills/*/SKILL.md` (+ `references/`)                  | managed  | The 12 skills, shared with Antigravity: frontmatter `name` and `description` only; `$ARGUMENTS` becomes "the task the user gave with this skill"             |
| `.agents/skills/{orchestrate,release-prep}/agents/openai.yaml` | managed  | `allow_implicit_invocation: false`: Codex runs these only when you call them (`$orchestrate`, `$release-prep`)                                               |
| `.codex/agents/*.toml`                                         | managed  | The 6 agents; instructions unchanged, `tools` and `model` dropped, so the reviewers are read-only **by instruction only**                                    |
| `.codex/hooks/stackjoist-*.mjs`                                | managed  | The same 3 hook scripts                                                                                                                                      |
| `.codex/hooks.json`                                            | merged   | PreToolUse `^Bash$` and `^(apply_patch\|Edit\|Write)$`, SessionStart; your own hooks and keys are kept; commands start at `$(git rev-parse --show-toplevel)` |

In Codex mode (`--agent codex`) the guards block instead of asking: the reason tells Codex to show you the exact command so you run it yourself. The file guard reads the paths (`*** Add File`, `*** Update File`, `*** Delete File`, `*** Move to`) and the added lines of an `apply_patch`. On Windows Codex starts hooks through `cmd.exe` (its source, `codex-rs/hooks/src/engine/command_runner.rs`, 0.180.0; the docs do not say so), so each hook also has a `commandWindows` that runs in cmd.exe and PowerShell. A hook whose command fails does not block anything, and Codex shows no clear sign of it: check `git push` once after installing.

Approve the hooks where you use Codex: in the CLI with `/hooks`, in the VS Code extension with **Review hooks** at the message box or Settings > Hooks. On Windows one approval does not cover both: Codex stores it under the project path including the case of the drive letter, and the CLI uses `E:\` where the extension uses `e:\` ([openai/codex#68301](https://github.com/openai/codex/issues/68301)). A changed `hooks.json` entry must be approved again.

The command guard finds `.env` writes by reading the command text, also when the path is in a variable of the same command. Code in a separate script, or a path built from pieces, is not seen.

## Google Antigravity (`--agents antigravity`)

From the Antigravity docs ([skills](https://antigravity.google/docs/skills), [subagents](https://antigravity.google/docs/subagents), [hooks](https://antigravity.google/docs/hooks)), checked 2026-12-14: AGENTS.md is read (each file cut at 24,000 bytes; ADR-022 keeps the core under 20,000); skills in `.agents/skills/`; workspace subagents in `.agents/agents/<name>.md` with `name` and `description` required, `tools` (default `[]`) and `model` (`inherit`, `flash` or `pro`). The docs name only the tools `read_file`, `edit_file`, `write_file` and `run_command`, and warn that an unknown tool name may make a subagent hang.

| Path                                          | Kind    | Notes                                                                                                                                                       |
| --------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.agents/skills/*/SKILL.md` (+ `references/`) | managed | The same 12 shared skills as for Codex (no `openai.yaml` unless Codex is also chosen)                                                                       |
| `.agents/agents/*.md`                         | managed | The 6 agents; `model: inherit`; tools mapped Read/Grep/Glob → `read_file`, Edit → `edit_file`, Write → `write_file`, Bash → `run_command`, WebFetch dropped |

| Agent                                               | Antigravity tools                                     |
| --------------------------------------------------- | ----------------------------------------------------- |
| `planner`                                           | `read_file`                                           |
| `implementer`, `test-engineer`                      | `read_file`, `edit_file`, `write_file`, `run_command` |
| `code-reviewer`, `security-reviewer`, `ui-reviewer` | `read_file`, `run_command`                            |

No hooks are installed for Antigravity yet (owner decision 2026-12-14): its workspace hooks fail open and the docs do not describe the tool input, so the guards could not be tested against it. Rely on the policy and on Antigravity's own permission settings. An unknown Claude Code tool in an agent makes the install stop instead of writing a name Antigravity might not know.

## Manual checklist (Antigravity)

In a scratch project after `add ai-workflows --agents antigravity`, opened in Antigravity:

1. The agent follows AGENTS.md (ask it which section covers verification; it should name section 10 and know about `docs/ai/policy-reference.md`).
2. The 12 skills are listed and `/plan-task` starts one.
3. The 6 agents are listed; asking for the `planner` agent runs it, and it does not edit files.
4. For a later task: record the JSON a workspace `PreToolUse` hook receives for a shell command and a file edit, so the guards can support Antigravity.

## Manual checklist (Codex)

In a scratch git project after `add ai-workflows --agents codex`:

1. Trust the project and approve the three StackJoist hooks where you will use Codex (CLI: `/hooks`; VS Code extension: **Review hooks** or Settings > Hooks), then start a new chat.
2. Codex lists the 12 skills; `$orchestrate` and `$release-prep` do not start on their own.
3. Asking Codex to use the `planner` agent works, and the reviewers do not edit files.
4. Asking Codex to run `git push` is blocked with the StackJoist reason.
5. Asking Codex to create `.env` is blocked, also when it uses a shell command; `.env.example` works.
6. A new session shows the PROGRESS "Next" text if `docs/PROGRESS.md` exists.

## Manual checklist (Claude Code)

Run in a scratch project after `add ai-workflows`, then restart Claude Code there:

1. `/skills` (or the `/` menu) lists the 12 skills; `/release-prep` and `/orchestrate` appear and are not started automatically.
2. `/agents` lists the 6 agents with the tools shown above.
3. A new session shows the PROGRESS "Next" text if `docs/PROGRESS.md` exists.
4. Asking Claude to run `git push` triggers a confirmation prompt; on Windows, also when you ask it to use its PowerShell tool.
5. Asking Claude to write `.env` is refused with the StackJoist reason; writing `.env.example` works.
6. Asking for "a plan for adding a /users endpoint" loads `plan-task` (and `api-endpoint` when implementing).
7. `/orchestrate add a health check` names a task size and only the agents it needs.

Record results (PASS / FAIL / NOT RUN) in `docs/PROGRESS.md`.

## Removing

Not automated yet. Delete the files listed under `files` in `.stackjoist/state.json`, remove the hook groups whose `args` point to `.claude/hooks/stackjoist-*` and the `ask` rules you do not want from `.claude/settings.json`, and remove the `@AGENTS.md` line from `CLAUDE.md` if desired.
