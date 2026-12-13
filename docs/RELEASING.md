# Releasing

Releases are published only by the owner, by starting `.github/workflows/release.yml` by hand. The workflow publishes to npm first, then creates the `v<version>` tag and the GitHub Release (see [GITHUB-RELEASES-PACKAGES.bn.md](GITHUB-RELEASES-PACKAGES.bn.md)). Nothing is published on push.

## One-time setup (owner)

1. **GitHub environment:** repository Settings → Environments → create `release`, add yourself as a required reviewer, and limit it to the `main` branch. Every release run then waits for your approval.
2. **npm trusted publisher** ([npm docs](https://docs.npmjs.com/trusted-publishers), read 2026-12-13): on npmjs.com, in the package settings of `create-stackjoist`, add a GitHub Actions trusted publisher with:
   - Organization or user: `stackjoist`
   - Repository: `stackjoist`
   - Workflow filename: `release.yml` (file name only)
   - Environment: `release`

   All fields are case-sensitive, and npm does not check them when you save; mistakes show up only at publish time (for example `ENEEDAUTH`). A new configuration must complete its first publish within 2 days, or it has to be deleted and created again.

3. **Not confirmed yet:** the npm docs do not say whether a trusted publisher can be added before the package name exists on npm. If npmjs.com offers no package settings for `create-stackjoist` yet, the first version has to be published once by hand: from a clean checkout of the release commit, run `pnpm install --frozen-lockfile && pnpm check`, then `npm publish --access public` with your 2FA, and then configure the trusted publisher for later versions. Check the current npm docs before deciding.
4. After trusted publishing works, consider npm's "Require two-factor authentication and disallow tokens" setting for the package.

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
