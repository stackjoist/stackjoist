# Security

StackJoist executes commands and writes files on the user's machine. These are the threats it is designed against and how each is mitigated. Status shows what is implemented.

| Risk                                          | Mitigation                                                                                                                                                                                         | Status                                 |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Path traversal / malicious project names      | Own validator: npm name rules, no `/ \ ..`, no absolute paths, no Windows reserved names (`CON`, `NUL`, `COM1`…), no trailing dot/space; target must resolve inside cwd unless `--dir` is explicit | Done (P1)                              |
| Existing directory collisions                 | Refuse when the target exists and is non-empty; never delete pre-existing content                                                                                                                  | Done (P1)                              |
| Symlinks                                      | `lstat` the target and write paths; refuse to write through symlinks; staging dir via `mkdtemp`                                                                                                    | Done (P1)                              |
| Command injection                             | All processes via execa argument arrays with `shell: false`; user input never concatenated into command strings                                                                                    | Done (P1)                              |
| Partial failure / cancellation                | Staging dir + atomic rename; cleanup deletes only the staging dir after checking its marker file                                                                                                   | Done (P1)                              |
| Overwriting user configuration (`add`)        | Plan + preview, conflicts block `--yes`, backups, hash-tracked managed files                                                                                                                       | Done (P3, ADR-013)                     |
| Secret leakage                                | Templates ship only `.env.example` (`.env` is never generated and is git-ignored); package `files` allowlist; pack check rejects `.env` files; full secret scan at release                         | Partly done (P2); scan in P7           |
| Install-time lifecycle scripts                | pnpm projects get an explicit `allowBuilds` policy; unneeded scripts are denied (ADR-011); NestJS + Prisma denies `prisma` and `@prisma/engines` (npm 12 blocks them too)                          | Done for Express (P2), NestJS (P6)     |
| Generated tests reaching production databases | Express tests start their own in-memory MongoDB and never read `MONGODB_URI`                                                                                                                       | Done for Express (P2); NestJS in P6    |
| Upstream drift / tampered generator output    | Exact generator pin; the sha256 of every file the generator writes must match a manifest in the recipe before anything is changed (ADR-016); scheduled canary                                      | Pin + manifest done (P4–P6); canary P7 |
| Network at generation time                    | Upstream recipes download the pinned generator from the npm registry through the user's own npm/pnpm configuration; a failed download fails generation and leaves nothing behind                   | by design (P4)                         |
| Malicious template content                    | Only first-party templates bundled in the tarball; no remote templates in v0.1                                                                                                                     | by design                              |
| AI agent overreach                            | Installer only adds `permissions.ask` rules, never `allow` or `bypassPermissions`; hooks documented as best-effort (Claude Code docs)                                                              | Done (P3, ADR-014)                     |
| Dependency vulnerabilities                    | `pnpm audit --prod` in CI; reviewed before release                                                                                                                                                 | P7                                     |

## Known issues in generated projects

- **NestJS + Prisma (2026-12-12):** `npm audit` reports GHSA-7589-6fvf-x4pw (high, ReDoS in `effect` <= 3.22.0). `@prisma/config` 7.10.1 pins `effect` 3.20.0 exactly. It is loaded only by the Prisma CLI (dev dependency) when it reads `prisma.config.ts`; the running API (`@prisma/client` runtime, `@prisma/adapter-pg`) does not load it. It appears in `npm audit --omit=dev` because `@prisma/client` declares `prisma` as an optional peer dependency. No Prisma 7.x release fixes it yet. StackJoist does not override Prisma's pinned dependency; re-check on the next Prisma 7.x release.

## Reporting

Security issues: contact the maintainer (Khaled Siddique, khaledssbd@gmail.com) privately; a `SECURITY` policy for the GitHub repo is added before the first release.
