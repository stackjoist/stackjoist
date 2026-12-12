# Compatibility

Versions checked with `npm view` on 2026-10-26 and refreshed on 2026-12-12. "Pinned" means the exact version StackJoist was tested with.

## StackJoist itself

| Item             | Supported                       | Notes                                                                         |
| ---------------- | ------------------------------- | ----------------------------------------------------------------------------- |
| Node.js          | `>=22.12.0` (tested 22, 24, 26) | Node 20 is EOL; `commander@15` requires ≥ 22.12                               |
| Module system    | ESM only                        |                                                                               |
| OS               | Windows, Linux, macOS           | Windows and Linux verified in CI every PR; macOS in the unit/CLI matrix       |
| Package managers | npm, pnpm                       | Yarn and Bun reported as unsupported (ADR-006)                                |
| TypeScript (dev) | 6.0.x                           | `typescript-eslint@8.72` peer range is `<6.1.0`; TS 7 not supported by it yet |

## Recipes _(filled in as each recipe is verified)_

| Recipe                  | Upstream / key versions                                                                                                                                                                                                                                                                                                                                                                                | Status                                                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Express + Mongoose      | express ^5.3.0, mongoose ^9.13.4, helmet ^9.0.0, zod ^4.6.7, mongodb-memory-server ^12.0.0, typescript ~6.0.3. Generated project needs Node >= 22.13 (ESLint 10, helmet 9) and, with pnpm, pnpm >= 10.26 (`allowBuilds`)                                                                                                                                                                               | Verified 2026-12-12 with npm 12.2.2 and pnpm 12.29.0 on Windows 11 / Node 24.22.3 (Linux/macOS: CI in P7)                       |
| Vite + React + Tailwind | create-vite **9.4.0** (exact pin; its `react-ts` output is checked by sha256), then vite ^8.4.0, react ^19.3.1, typescript ~7.0.2, oxlint ^1.94.0 (upstream ranges kept), plus tailwindcss/@tailwindcss/vite ^4.3.5, vitest ^5.1.2, jsdom ^31.2.0, @playwright/test ^1.66.0, @axe-core/playwright ^4.14.1, prettier ^3.10.2. Generated project needs Node >= 22.12; no pnpm build-script policy needed | Verified 2026-12-12 with npm 12.2.2 and pnpm 12.15.0 on Windows 11 / Node 24.22.3, E2E in Chromium only (Linux/macOS: CI in P7) |
| Next.js + Tailwind      | create-next-app 16.4.x                                                                                                                                                                                                                                                                                                                                                                                 | planned (P5)                                                                                                                    |
| NestJS + Prisma         | @nestjs/cli 12.x, prisma 7.x stable                                                                                                                                                                                                                                                                                                                                                                    | planned (P6)                                                                                                                    |

## Known upstream facts

- create-vite 9.4.0 (2026-12-12) generates TypeScript 7 and oxlint instead of ESLint for `react-ts`; the Vite recipe keeps both (ADR-017), so its toolchain differs from the Express recipe (TS 6 + ESLint, ADR-008).
- pnpm 12.29 refuses packages published within its `minimumReleaseAge` window and offers to write `minimumReleaseAgeExclude` entries. StackJoist never commits such exclusions: version floors are set to releases older than the window (for example eslint ^10.16.0 on 2026-12-12, while 10.17.0 was one day old).
- `prisma`'s `latest` dist-tag pointed to `8.0.0-rc.27` on 2026-10-26; StackJoist pins the 7.x stable line (ADR-002).
