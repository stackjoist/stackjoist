# Releasing

Releases are published only by the owner, by starting `.github/workflows/release.yml` by hand. The workflow publishes to npm first, then creates the `v<version>` tag and the GitHub Release (see [GITHUB-RELEASES-PACKAGES.bn.md](GITHUB-RELEASES-PACKAGES.bn.md)). Nothing is published on push.

## One-time setup (owner)

1. **GitHub environment** (done 2026-12-14): repository Settings → Environments → `release`, with the owner as required reviewer ("Prevent self-review" off, so the owner can approve their own run), deployments limited to the `main` branch, and GitHub's default "Allow administrators to bypass" left on. Every release run waits for approval.
2. **First publish by hand.** The npm docs (read 2026-12-14) configure trusted publishers in the package's settings on npmjs.com, which exist only after the first publish. So `0.1.0` is published once from the owner's machine: from a clean checkout of the release commit, run `pnpm install --frozen-lockfile && pnpm check`, then `npm publish --access public` with your 2FA. Then create the tag and GitHub Release by hand, on GitHub → Releases → Draft a new release (tag `v0.1.0` on the release commit, marked as a pre-release) or with `gh release create v0.1.0 --target <commit> --notes-file <notes> --prerelease`; `node scripts/release-check.mjs 0.1.0 --notes-out <notes>` writes the notes before you publish). Provenance is generated only by trusted publishing, so `0.1.0` has none. Done for `0.1.0` on 2026-12-14. Publishing needs 2FA on the npm account, and the security-key prompt needs a real terminal (an agent's non-interactive shell gets `EOTP`). npm also creates a `0.0.0-stage` placeholder version for a new package; it is npm's own and can be left alone.
3. **npm trusted publisher** ([npm docs](https://docs.npmjs.com/trusted-publishers)): after the first publish, in the package settings of `create-stackjoist`, add a GitHub Actions trusted publisher with:
   - Organization or user: `stackjoist`
   - Repository: `stackjoist`
   - Workflow filename: `release.yml` (file name only)
   - Environment: `release`
   - Allowed actions: **tick "npm publish"**. Configurations created after 2026-09-03 allow only `npm stage publish` by default, and `release.yml` runs `npm publish`, so without this the next release fails. (Stage-only plus a 2FA approval on npmjs.com is stricter; it would need `release.yml` to run `npm stage publish` instead.)

   All fields are case-sensitive, and npm does not check them when you save; mistakes show up only at publish time (for example `ENEEDAUTH`). A new configuration must complete its first publish within 2 days, or it expires and has to be deleted and created again, so add it shortly before the next release.

4. After trusted publishing works, consider npm's "Require two-factor authentication and disallow tokens" setting for the package. npm's 2026 restrictions on 2FA-bypass tokens (no direct publishing from about January 2027) do not affect this setup, which uses no tokens.

Requirements from the npm docs: npm CLI 11.5.1 or later and Node.js 22.14.0 or later (the workflow uses Node 24 and checks the npm version), the `id-token: write` permission, a public repository for provenance, and a `repository.url` in package.json that matches the GitHub repository. Provenance is generated automatically.

## Each release

1. Make sure the latest `main` passed CI, and that the nightly recipe run (`recipes.yml`) passed on all three operating systems.
2. On a branch, set `version` in package.json (for example `0.1.0`) and rename `## [Unreleased]` in CHANGELOG.md to `## [0.1.0] - YYYY-MM-DD`. Merge to `main`.
3. Locally, `node scripts/release-check.mjs 0.1.0` must pass. It checks the version, the CHANGELOG section, and that neither the tag nor the npm version exists yet.
4. GitHub → Actions → Release → Run workflow on `main`, version `0.1.0`. Approve the `release` environment when asked.
5. The workflow runs the release checks and `pnpm check`, publishes with `npm publish --access public`, then creates the tag and the GitHub Release from the CHANGELOG section. `0.x` versions are marked as pre-releases.
6. Afterwards, check that `npm create stackjoist@latest` works in an empty folder, and that the npm page shows the provenance.

## If something goes wrong

- Publish failed: nothing is tagged. Fix the cause and run the workflow again with the same version.
- Publish succeeded but the GitHub Release failed: do not publish again. Create the release by hand with `gh release create v<version> --target <commit> --notes-file <notes>`.
- A published version is broken: publish a fix as a new patch version. Never move or delete a released tag, and do not unpublish (npm allows it only in narrow cases, and users may depend on the version).
