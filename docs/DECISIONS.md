# Decisions

Format: context, decision, alternatives, consequences, status. The original baseline proposal is in git history (commit `10c6bf2`, `docs/PROPOSAL.md`).

---

## ADR-000 — Baseline approved

- **Date:** 2026-10-26 · **Status:** Accepted (owner: "etai final, shuru koro")
- **Decision:** The baseline proposal is approved with the owner's answers (ADR-001…007). Implementation proceeds phase by phase per [TASKS.md](TASKS.md).

## ADR-001 — v0.1 scope includes all four initial recipes

- **Date:** 2026-10-26 · **Status:** Accepted (owner, answer to Q2)
- **Context:** The proposal recommended v0.1 = Express + Vite, with Next.js and NestJS+Prisma in v0.2.
- **Decision:** v0.1 ships all four recipes: Express+Mongoose, Vite+React+Tailwind, Next.js+Tailwind, NestJS+PostgreSQL+Prisma.
- **Alternatives:** Two recipes first (rejected by owner).
- **Consequences:** Roadmap phases P6 (Next.js) and P7 (NestJS+Prisma) move into the v0.1 MVP, and release readiness (P5) moves after them. CI cost and the verification matrix grow; each recipe must still be fully verified before release.

## ADR-002 — Prisma pinned to the stable 7.x line

- **Date:** 2026-10-26 · **Status:** Accepted (owner, Q3)
- **Context:** npm `latest` for `prisma` points to `8.0.0-rc.27`; last stable is `7.10.1`.
- **Decision:** The NestJS recipe uses Prisma 7.x stable. Prisma 7's configuration and client-generation workflow is verified against the installed version's docs during P7.
- **Consequences:** A later move to Prisma 8 is a deliberate, separately tested upgrade.

## ADR-003 — Owner's AGENTS.md is installed verbatim in generated projects

- **Date:** 2026-10-26 · **Status:** Accepted (owner, Q4); placement superseded by ADR-021 (the text is still verbatim, now inside a marker block) and ADR-022 (split into AGENTS.md and a reference file, both verbatim)
- **Decision:** `add ai-workflows` installs the owner's `AGENTS.md` unchanged as a managed, hash-tracked file. `CLAUDE.md` gets `@AGENTS.md`. Updates follow the managed-file rule: unchanged files are replaced; user-edited files get a `.stackforge-new` sibling instead.
- **Alternatives:** A short AGENTS.md pointing to a versioned copy under `.stackforge/policy/` (rejected).
- **Consequences:** One policy text everywhere. Its stack-specific sections are already conditional ("when used").

## ADR-004 — AI workflow delivered as managed files in `.claude/`

- **Date:** 2026-10-26 · **Status:** Accepted (owner, Q5)
- **Decision:** Skills, agents and hooks are written into the project's `.claude/` folder and committed with it. A Claude Code plugin/marketplace distribution is not part of v0.1.
- **Consequences:** Works for the whole team without extra install steps. StackForge owns update and conflict handling through `.stackforge/ai-manifest.json`.

## ADR-005 — License and author

- **Date:** 2026-10-26 · **Status:** Accepted (owner, Q6)
- **Decision:** MIT license. Author: Khaled Siddique <khaledssbd@gmail.com>. Repository URL to be added once the name is final.

## ADR-006 — Supported package managers: npm and pnpm

- **Date:** 2026-10-26 · **Status:** Accepted (owner, Q7)
- **Decision:** v0.1 verifies npm and pnpm only. Yarn and Bun are detected and reported as unsupported with a clear message.

## ADR-007 — Name: StackJoist

- **Date:** 2026-10-26 · **Status:** Accepted (owner)
- **Context:** `create-stackforge`, `stackforge` and `stackforge-cli` are taken on npm by unrelated projects, one with near-identical scope. Owner prioritised SEO and a unique brand term.
- **Decision:** Brand **StackJoist**; npm package `create-stackjoist`; bins `create-stackjoist` and `stackjoist`; repository https://github.com/stackjoist/stackjoist (organization owned by the owner's personal account).
- **Checks (2026-10-26):** npm `create-stackjoist`, `stackjoist`, `stack-joist` unregistered; GitHub name `stackjoist` was free (now the org); `stackjoist.com/.dev/.io` unregistered via RDAP; no existing software found by web search.
- **Alternatives:** stackmason (owner saw it in search results), plinthkit, keelstack, lintelkit; trussjs (npm would reject: punctuation-only difference from `truss.js`).
- **Consequences / risks:** "Joist" is used by a contractor app and the `joist` TS ORM; mild confusion risk for the bare word. npm names cannot be reserved before the first publish. Formal trademark search and domain purchase are owner actions.

## ADR-008 — TypeScript 6.0.x for development

- **Date:** 2026-10-26 · **Status:** Accepted
- **Context:** TypeScript 7.0 (native compiler) is the latest release, but `typescript-eslint@8.72` declares `typescript >=4.8.4 <6.1.0`.
- **Decision:** Use TypeScript 6.0.x. Revisit when `typescript-eslint` supports 7.x.

## ADR-009 — Single package, two bins, plain `tsc`

- **Date:** 2026-10-26 · **Status:** Accepted (part of the approved baseline)
- **Decision:** One npm package (no monorepo) exposing `create-stackjoist` and `stackjoist`, both running the same CLI. Build with plain `tsc` (no bundler). The AI workflow carries its own version in `assets/ai/workflow.json`.
- **Alternatives:** pnpm monorepo with separate packages; tsup/tsdown bundling.
- **Revisit when:** the AI workflow needs an independent release cadence, or CLI startup time measurably needs bundling.

## ADR-010 — Own npm-name validator instead of `validate-npm-package-name`

- **Date:** 2026-10-26 · **Status:** Accepted
- **Context:** `validate-npm-package-name@8` requires Node `^22.22.2 || ^24.15.0 || >=26`, narrower than our `>=22.12`. We also need extra filesystem rules (Windows reserved names, traversal) that it does not cover.
- **Decision:** Implement the documented npm naming rules plus filesystem rules in `src/core/names.ts`, covered by table-driven tests.
- **Consequences:** One fewer runtime dependency; we maintain the rules ourselves.

## ADR-011 — pnpm build-script policy in generated projects

- **Date:** 2026-10-26 · **Status:** Accepted
- **Context:** pnpm 12 fails `pnpm install` (`ERR_PNPM_IGNORED_BUILDS`) when a dependency has an install script that is not reviewed in `allowBuilds` (pnpm ≥ 10.26; the older `onlyBuiltDependencies` family was removed in pnpm 11). The Express recipe pulls in `esbuild` (via `tsx`) and `mongodb-memory-server`.
- **Decision:** For pnpm, recipes write `pnpm-workspace.yaml` with an explicit `allowBuilds` entry per package. Both are set to `false`: esbuild's script only verifies its binary, and mongodb-memory-server downloads MongoDB on first use anyway. Verified: install, tests and build pass with both denied.
- **Consequences:** Fewer scripts run on users' machines. Each new recipe must review its own install scripts. npm still runs install scripts as usual.

## ADR-012 — First-party templates shipped inside the package

- **Date:** 2026-10-26 · **Status:** Accepted
- **Decision:** Template files live in `assets/templates/<recipe>/` and are copied as-is; only listed files get `{{placeholder}}` substitution, and unknown placeholders fail generation. `package.json` is generated in code so tested version ranges live in one place. `.gitignore` is stored as `_gitignore` because npm never packs `.gitignore`.
- **Alternatives:** Downloading templates at runtime (rejected: network dependency, supply-chain risk); copying from a git repo (same).
- **Consequences:** Templates are versioned with the CLI and verified by the pack smoke test from an installed tarball.

## ADR-013 — Add-on file ownership: managed vs merged, never overwrite

- **Date:** 2026-10-26 · **Status:** Accepted
- **Decision:** Files an add-on owns are hash-tracked in `.stackjoist/state.json` and replaced on update only if unchanged since StackJoist wrote them; otherwise the new version is written as `<file>.stackjoist-new`. Files the user owns (`CLAUDE.md`, `.claude/settings.json`) only receive idempotent merges. Unmanaged differing files are conflicts: `--yes` refuses; interactive confirmation writes sidecars only. Every replaced or merged file is backed up first. One state file for all add-ons replaces the earlier `ai-manifest.json` idea.
- **Alternatives:** three-way merges (complex, error-prone for prose files); overwrite with backup (loses user intent silently).
- **Consequences:** Updates are safe but may leave `.stackjoist-new` files for the user to merge. Removal is not automated.

## ADR-014 — Claude Code hooks in exec form, failing open

- **Date:** 2026-10-26 · **Status:** Accepted
- **Decision:** Hooks are Node scripts registered as `"command": "node"` with `args: ["${CLAUDE_PROJECT_DIR}/.claude/hooks/…"]`, which the docs say runs without a shell on every OS. Scripts fail open on malformed input. Hard control comes from `permissions.ask` rules, which the docs say are evaluated before allow rules.
- **Consequences:** Works on Windows without Git Bash. A broken hook never blocks work, so hooks are documented as a safety net only.

## ADR-015 — GitHub Actions pinned to commit SHAs in generated CI

- **Date:** 2026-10-26 · **Status:** Accepted
- **Decision:** The `ci-github` add-on pins actions/checkout v7.0.1, actions/setup-node v7.1.0 and pnpm/action-setup v6.1.0 to full commit SHAs (verified via the GitHub API) with the version in a comment, uses `permissions: contents: read` and `persist-credentials: false`.
- **Consequences:** A moved tag cannot change what runs; updating actions is a deliberate change.

## ADR-016 — Upstream + overlay with a hash manifest of the generator output

- **Date:** 2026-12-12 · **Status:** Accepted
- **Context:** The approved architecture runs upstream generators at an exact version and overlays StackJoist's files. Editing upstream files "syntax-aware" needs parsers per file type, and silent upstream changes could make an overlay produce a broken project.
- **Decision:** A recipe pins the generator version and stores the sha256 of every file it writes (`src/recipes/<id>/upstream.ts`). Generation runs the generator into a subdirectory of the staging directory, then an `expect-tree` step requires an exact match (no missing, changed or extra files) before `hoist` moves the files to the root. Overlay files then `replace` (must exist) or `create` (must not exist) files, and `remove` deletes unused upstream files. `scripts/upstream-manifest.mjs` regenerates the manifest after a deliberate version bump. The generator runs through the selected package manager (`npm exec --yes --` or `pnpm dlx`). (Amended 2026-12-23: when a dependency of the generator writes the files, `pinned` gives its exact version too, and the generator runs through `npm exec --package … --package …` for both package managers. `@nestjs/schematics` 12.1.0 had changed the output of the pinned `@nestjs/cli`. `pnpm dlx` with both packages still gave the CLI the newest schematics. Consequence: a nestjs-prisma project created with pnpm also needs npm, which ships with Node.)
- **Alternatives:** syntax-aware edits with shape checks (more code, still fragile); vendoring upstream files as a first-party template (no network, but StackJoist would own every upstream file and drift from upstream).
- **Consequences:** Any upstream change, including a tampered download, stops generation with a clear error and leaves nothing behind. Whole files are replaced, so overlays stay simple. Creating an upstream-based project needs network access to the npm registry. Bumping the generator is a deliberate change: new manifest, overlay review, full recipe verification.

## ADR-017 — Vite recipe keeps create-vite's TypeScript 7 + oxlint toolchain

- **Date:** 2026-12-12 · **Status:** Accepted (owner approved 2026-12-12)
- **Context:** create-vite 9.4.0's `react-ts` template uses TypeScript ~7.0.2 and oxlint. StackJoist itself and the Express recipe use TypeScript 6 + ESLint because `typescript-eslint` does not support TS 7 yet (ADR-008).
- **Decision:** Keep upstream's toolchain in the generated Vite project. The overlay adds Tailwind 4, Prettier, Vitest + Testing Library (jsdom) and Playwright + axe; `lint` runs `oxlint --deny-warnings`.
- **Alternatives:** downgrade to TS 6 + ESLint for uniformity (large overlay working against upstream); first-party template (see ADR-016).
- **Consequences:** Recipes differ in lint and TypeScript tooling. Generated projects are independent, so this affects only documentation and the AI workflow's lint guidance (which runs the project's own `lint` script).

## ADR-018 — Next.js recipe keeps upstream AGENTS.md and agent rules

- **Date:** 2026-12-12 · **Status:** Accepted (owner decision 2026-12-12)
- **Context:** create-next-app 16.5.1 writes `AGENTS.md` (Next.js agent rules and upgrade reminders), and `next dev` re-adds those marker blocks on every start unless `agentRules: false` and `experimental.agentUpgrade: false` are set in `next.config`. The `ai-workflows` add-on installs the owner's `AGENTS.md` verbatim as a managed file (ADR-003, ADR-013).
- **Decision:** The `nextjs` recipe keeps upstream behaviour: `AGENTS.md` and `next.config.ts` are not changed. The same principle as ADR-017 applies to the rest of the toolchain (TypeScript ^5, ESLint + eslint-config-next, Tailwind via the Turbopack loader, Cache Components on). Deviations: Google Fonts are replaced by the system font stack (no network during `build`), and `@types/node` is raised to ^22 (Node floor, Vitest peer range).
- **Alternatives:** disable Next.js agent rules so the owner's `AGENTS.md` stays untouched (recommended at the time, not chosen); teach the add-on to merge `AGENTS.md` around Next.js marker blocks (larger change to ADR-003/ADR-013).
- **Consequences:** (Superseded by ADR-021 on 2026-12-13: the policy is now a marker block, so there is no conflict.) `add ai-workflows` in a Next.js project reports `AGENTS.md` as a conflict, so `--yes` refuses and interactive confirmation writes `AGENTS.md.stackjoist-new`; after the owner's file is installed, `next dev` appends its blocks, so later workflow updates go to a sidecar. Documented as a known limitation; a merge strategy for `AGENTS.md` is a follow-up candidate.

## ADR-019 — NestJS + Prisma recipe: upstream Nest CLI, Prisma 7 with a driver adapter, Docker-free database tests

- **Date:** 2026-12-12 · **Status:** Accepted (owner approved going ahead 2026-12-12)
- **Context:** `@nestjs/cli` 12.0.15 generates an ESM project with Vitest, type-aware oxlint, TypeScript ^6, `AGENTS.md` and `CLAUDE.md`. It writes the platform's line endings (CRLF on Windows). Prisma 7 (stable 7.10.1; `latest` is an 8.0 release candidate) needs a driver adapter and `prisma.config.ts`, and does not read `.env` itself. Docker is not available on every developer machine.
- **Decision:** Upstream + overlay as in ADR-016, keeping the Nest CLI's toolchain, ranges, `AGENTS.md` and `CLAUDE.md` (same principle as ADR-017/018). Deviations: `@nestjs/mau` and the `deploy` script (a hosted deployment service) are not kept; `lint` adds `--deny-warnings`; `format` covers the whole project. A new `normalize-eol` plan op converts the generator's text output to LF before the hash check, so one manifest works on every OS. Prisma ^7.10.1 (`prisma`, `@prisma/client`, `@prisma/adapter-pg` on one range) with the `prisma-client` generator (ESM, `.js` imports) into `src/generated/prisma` (generated on install and build, not committed), `process.loadEnvFile()` instead of dotenv. Validation uses Nest's `StandardSchemaValidationPipe` with Zod. e2e tests start a throwaway PostgreSQL in-process with `@prisma/dev` (PGlite) on free ports and apply the migrations with `prisma migrate deploy`; `TEST_DATABASE_URL` switches to a real PostgreSQL (CI). The initial migration is generated with `prisma migrate diff` (`migrate dev` against `@prisma/dev` failed with P1017).
- **Alternatives:** first-party template (drifts from Nest); Docker/Testcontainers for tests (no Docker on this machine, slower); mocking Prisma in e2e (would not test SQL, migrations or constraints); `@nestjs/config` + dotenv (extra dependencies for what Zod + `process.loadEnvFile` cover).
- **Consequences:** Database behaviour is tested against real PostgreSQL semantics (PGlite) without Docker; PGlite is not a full PostgreSQL server, so CI should also run against a real PostgreSQL via `TEST_DATABASE_URL` (P7). The Nest CLI's `AGENTS.md` still names the sample `AppController`/`AppService` that the overlay removes; the README says so. npm 12 and pnpm block Prisma's own install scripts; the project's `postinstall` (`prisma generate`) is what makes the client, and all checks pass without the blocked scripts. pnpm 12 fails the install for unreviewed scripts, so pnpm projects get an `allowBuilds` policy that denies both (ADR-011). `npm audit` reports a high-severity ReDoS advisory (GHSA-7589-6fvf-x4pw) in `effect` 3.20.0, which `@prisma/config` 7.10.1 pins exactly; it is used by the Prisma CLI when it loads its config, not by the running API. No Prisma 7.x release fixes it yet; StackJoist does not override Prisma's pinned dependency (accepted by the owner as a known issue on 2026-12-12, tracked in SECURITY.md).

## ADR-020 — CI, nightly recipe runs, gitleaks CLI and manual trusted publishing

- **Date:** 2026-12-13 · **Status:** Accepted (owner decisions 2026-12-13)
- **Context:** v0.1 needs proof on Linux as well as Windows (PRD acceptance 5), DB and Docker checks that cannot run on the dev machine, early warning when a pinned generator changes (ADR-016), a secret scan before release, and a release path that cannot publish by accident.
- **Decision:** `ci.yml` runs `pnpm check` on every push and PR on Ubuntu and Windows × Node 22 and 24, plus `pnpm audit --prod` and a gitleaks scan of the full history. `recipes.yml` runs the full recipe verification nightly and on demand on Ubuntu (with a real PostgreSQL service and Docker), Windows and macOS. `canary.yml` checks weekly for newer generator releases and fails when one writes different files; bumps stay manual. (Amended 2026-12-14: it also regenerates every pinned version and compares it with the manifest, on Ubuntu, Windows and macOS, after the first `recipes.yml` run found an OS-specific `package.json` from create-next-app that the canary had not checked.) Secret scanning uses the gitleaks CLI (MIT) at a pinned version with a checksum check; reviewed false positives go in `.gitleaksignore`. `release.yml` runs only when started by hand on `main`, waits for approval in the `release` environment, publishes to npm with trusted publishing (OIDC, no stored token, automatic provenance), then creates the tag and GitHub Release. All actions are pinned to commit SHAs (ADR-015).
- **Alternatives:** macOS on every PR (slower, costs more on private repos); gitleaks-action (commercial EULA, license key for organization accounts, sends the repo name and owner to a license service); GitHub's built-in secret scanning (a repository setting, not reviewable in the repo); publishing with an `NPM_TOKEN` secret (a long-lived credential); release on tag push (easy to trigger by accident).
- **Consequences:** macOS problems show up only in the nightly run. Workflows are proven only by real GitHub runs after a push. The owner must set up the `release` environment and the npm trusted publisher once (docs/RELEASING.md); whether npm allows that before the first publish is not confirmed by its docs.

## ADR-021 — The AGENTS.md policy is a marker block, not a whole managed file

- **Date:** 2026-12-13 · **Status:** Accepted (owner decisions 2026-12-13: block at the top of the file, markers always)
- **Context:** create-next-app and the Nest CLI write their own `AGENTS.md`, and `next dev` keeps its blocks in it (ADR-018, ADR-019). Next.js only ever upserts its own `<!-- BEGIN:nextjs-… -->` … `<!-- END:… -->` blocks and appends them when missing (`next/dist/server/lib/generate-agent-files.js`, 16.5.1). Installing the policy as a whole managed file (ADR-003, ADR-013) therefore made `add ai-workflows` conflict in those projects.
- **Decision:** A third kind of add-on change, `block`: StackJoist owns only the text between `<!-- BEGIN:stackjoist-policy -->` and `<!-- END:stackjoist-policy -->`. The policy text inside is still the owner's `AGENTS.md`, verbatim. A missing block is inserted at the top of the file (or makes up the whole file); an existing block's body is replaced in place. `.stackjoist/state.json` records the hash of the block body (`block: "policy"`), so text outside the markers can change freely. An edited block gets `AGENTS.md.stackjoist-new` on update (ADR-013), an untracked block with different content is a conflict, and broken markers (one missing, two blocks, wrong order) are a conflict with nothing written. The file's line endings are kept. A whole-file install from before this decision is moved into the block when unedited, and is a conflict when edited.
- **Alternatives:** keep the whole managed file and accept the conflict (ADR-018 status quo); append the block at the end like Next.js (the long policy would come after framework notes); markers only when another `AGENTS.md` exists (two behaviours to test and explain); three-way merges (rejected in ADR-013).
- **Consequences:** `add ai-workflows` works in Next.js and NestJS projects without `--yes` refusing, and `next dev` keeps its blocks below ours. Two HTML comments appear in every `AGENTS.md`; they do not render in Markdown. Agents read the owner's policy first, then framework notes. Removal stays manual (delete the block and the files listed in the state file).

## ADR-022 — Split the policy into an AGENTS.md core and a reference file

- **Date:** 2026-12-14 · **Status:** Accepted (owner decision 2026-12-14, "split it")
- **Context:** The owner's policy is 32,825 bytes. Codex loads at most 32 KiB (`project_doc_max_bytes`) of AGENTS.md text across the whole chain, and Antigravity cuts each AGENTS.md at 24,000 bytes (official docs read 2026-12-14). With framework blocks such as Next.js's, both would drop the end of the policy without warning.
- **Decision:** The add-on keeps one source, the owner's `AGENTS.md` (still shipped byte-for-byte, ADR-003), and splits it at install time. The AGENTS.md block holds the header and sections 0, 1, 2, 5, 6, 10 and 12–15 (the rules every task needs: principles, discovery, research, approval, implementation, verification, git, handoff, response format). Sections 3, 4, 7, 8, 9 and 11 (system design, documentation layout, stack rules, testing detail, SEO/GEO, operations) move verbatim to `docs/ai/policy-reference.md`, a managed file. Each moved section keeps its numbered heading in AGENTS.md with a one-line pointer, so references such as "Section 8" still resolve. Tests prove that joining the parts gives the source back, that AGENTS.md stays under 20,000 bytes, and that the required policy text is present across both parts.
- **Alternatives:** raise Codex's limit in `.codex/config.toml` and split into `.agents/rules/*.md` for Antigravity (works only in trusted Codex projects; Antigravity would still cut AGENTS.md itself); ask the owner to shorten the policy; keep it whole and accept truncation.
- **Consequences:** Agents read the reference sections only when the pointer leads them there, not up front. The policy text is unchanged; only its placement differs. Existing installs update on the next `add ai-workflows` run (the block changes, the reference file is new). If the owner renumbers or removes a moved section, the split refuses to run until the list in `src/addons/ai-workflows/policy.ts` is updated.

## ADR-023 — Adapters for OpenAI Codex and Google Antigravity

- **Date:** 2026-12-14 · **Status:** Accepted (owner decisions 2026-12-14: both agents, Antigravity without hooks for now)
- **Context:** The owner works with Claude Code, OpenAI Codex and Google Antigravity. All three read `AGENTS.md` (ADR-022 keeps it small enough). Codex and Antigravity both read skills from `.agents/skills/<name>/SKILL.md`, but differ elsewhere (official docs read 2026-12-14): Codex custom agents are TOML files in `.codex/agents/` with `name`, `description` and `developer_instructions` and no per-agent tool list; Codex hooks live in `.codex/hooks.json`, run only in trusted projects after the user approves each one in `/hooks`, block with exit 2 or a `deny` decision, and do not support `ask` for PreToolUse; `apply_patch` sends the patch text in `tool_input.command`. Antigravity subagents are Markdown in `.agents/agents/` with documented tool names, and its hooks fail open with an undocumented tool-input shape.
- **Decision:** One neutral source (`assets/ai/skills`, `assets/ai/agents`, `assets/ai/hooks`) and an adapter per agent, chosen with `--agents` (T8.2).
  - **Shared skills** (Codex or Antigravity): `.agents/skills/<name>/SKILL.md` keeps only `name` and `description` in the frontmatter, and `$ARGUMENTS` becomes "the task the user gave with this skill". A skill marked `disable-model-invocation: true` also gets Codex's `agents/openai.yaml` with `allow_implicit_invocation: false`.
  - **Codex agents:** each neutral agent becomes `.codex/agents/<name>.toml`; `tools` and `model` are dropped, the body becomes `developer_instructions` (a TOML literal string; `'''` in a body is refused).
  - **Codex hooks:** the three hook scripts are copied to `.codex/hooks/` and merged into `.codex/hooks.json` (PreToolUse `^Bash$` and `^(apply_patch|Edit|Write)$`, SessionStart), keeping the user's own hooks. Commands start from `$(git rev-parse --show-toplevel)`, as in the Codex docs. With `--agent codex` the guards turn `ask` into `deny` with a reason telling the agent to hand the command to the user, and the file guard reads paths and added lines from `apply_patch` headers.
  - **Antigravity agents:** each neutral agent becomes `.agents/agents/<name>.md` with `model: inherit` and only the documented tool names: Read, Grep and Glob → `read_file`, Edit → `edit_file`, Write → `write_file`, Bash → `run_command`, WebFetch dropped. Any other tool stops the install, because the docs warn an unknown name can make a subagent hang. No hooks.
  - Codex's `agents/openai.yaml` is written only when Codex is chosen.
  - Each check is per agent; `targetNotes` add per-agent limitations and next steps.
- **Alternatives:** a single generic format for every agent (none exists; Codex and Antigravity read different agent files); allow risky commands in Codex because `ask` is missing (weaker than the policy, which requires approval); Codex `.rules` files for command approval (a separate experimental format; can be added later); Antigravity hooks now (fail open and undocumented input; deferred until the owner records a real payload, T8.6).
- **Consequences:** Codex reviewers are read-only by instruction only. Risky commands are blocked, not asked, in Codex; the user runs them. Codex hooks do nothing until the project is trusted and the hooks are approved in `/hooks`, which the next steps say. On Windows the hook commands work in bash and PowerShell but not cmd.exe; the docs do not say which shell Codex uses (manual checklist, T8.6). Amended 2026-12-30: Codex uses cmd.exe, so the hooks never ran there; each hook now also has a `commandWindows` without shell syntax (`node -e`), and `command` is unchanged for macOS and Linux. Choosing fewer agents later does not remove files.
