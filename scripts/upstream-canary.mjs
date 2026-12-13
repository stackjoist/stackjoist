// Scheduled canary (ADR-016): for every recipe built on an upstream generator, checks
// whether the generator has a newer release and whether that release writes different
// files than the pinned one. It never changes the recipes: a bump stays a deliberate,
// fully verified change. Exit 1 when a newer release's output differs (action needed).
// Usage: pnpm build && node scripts/upstream-canary.mjs
import { appendFile } from 'node:fs/promises';
import { execa } from 'execa';
import { diffManifests, generateManifest, loadUpstream } from './lib/upstream.mjs';

const { recipes } = await import(new URL('../dist/recipes/registry.js', import.meta.url).href);

const rows = [];
let attention = false;
for (const recipe of recipes) {
  const upstream = await loadUpstream(recipe.id);
  if (!upstream) continue;
  const latest = (
    await execa('npm', ['view', `${upstream.package}@latest`, 'version'], { stdin: 'ignore' })
  ).stdout.trim();
  if (latest === upstream.version) {
    rows.push([recipe.id, upstream.package, upstream.version, latest, 'up to date']);
    continue;
  }
  // The pinned output is re-checked too: a moved dist-tag or a changed package would show here.
  const pinnedNow = diffManifests(
    upstream.files,
    await generateManifest(upstream, upstream.version),
  );
  const diff = diffManifests(upstream.files, await generateManifest(upstream, latest));
  const describe = ({ missing, added, changed }) =>
    [
      changed.length ? `changed: ${changed.join(', ')}` : '',
      added.length ? `added: ${added.join(', ')}` : '',
      missing.length ? `missing: ${missing.join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('; ');
  const pinnedChanged = describe(pinnedNow);
  const latestChanged = describe(diff);
  if (pinnedChanged) attention = true;
  if (latestChanged) attention = true;
  rows.push([
    recipe.id,
    upstream.package,
    upstream.version,
    latest,
    [
      pinnedChanged ? `PINNED VERSION CHANGED (${pinnedChanged})` : '',
      latestChanged
        ? `new release writes different files (${latestChanged})`
        : 'new release, same files: bump candidate',
    ]
      .filter(Boolean)
      .join('; '),
  ]);
}

const table = [
  '| Recipe | Generator | Pinned | Latest | Result |',
  '| --- | --- | --- | --- | --- |',
  ...rows.map((row) => `| ${row.join(' | ')} |`),
].join('\n');
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `## Upstream canary\n\n${table}\n`);
}
if (attention) {
  console.log(
    '\nAction needed: review the differences, then bump deliberately (see docs/DEVELOPMENT.md).',
  );
  process.exit(1);
}
