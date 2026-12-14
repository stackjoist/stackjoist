// Scheduled canary (ADR-016): for every recipe built on an upstream generator, regenerates
// the pinned version and compares it with the recipe's manifest (so OS-specific or changed
// output is caught), then checks whether a newer release writes different files. It never
// changes the recipes: a bump stays a deliberate, fully verified change. Exit 1 when the pinned output or a newer release's output differs.
// Usage: pnpm build && node scripts/upstream-canary.mjs
import { appendFile } from 'node:fs/promises';
import { execa } from 'execa';
import { diffManifests, generateManifest, loadUpstream } from './lib/upstream.mjs';

const { recipes } = await import(new URL('../dist/recipes/registry.js', import.meta.url).href);

const describe = ({ missing, added, changed }) =>
  [
    changed.length ? `changed: ${changed.join(', ')}` : '',
    added.length ? `added: ${added.join(', ')}` : '',
    missing.length ? `missing: ${missing.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('; ');

const rows = [];
let attention = false;
for (const recipe of recipes) {
  const upstream = await loadUpstream(recipe.id);
  if (!upstream) continue;
  // The pinned version is regenerated every run: a moved dist-tag, a republished package or
  // output that differs on this OS (line endings, paths) would break `create` here.
  const pinnedChanged = describe(
    diffManifests(upstream.files, await generateManifest(upstream, upstream.version)),
  );
  const latest = (
    await execa('npm', ['view', `${upstream.package}@latest`, 'version'], { stdin: 'ignore' })
  ).stdout.trim();
  const results = [
    pinnedChanged ? `PINNED OUTPUT DIFFERS (${pinnedChanged})` : 'pinned output matches',
  ];
  if (latest !== upstream.version) {
    const latestChanged = describe(
      diffManifests(upstream.files, await generateManifest(upstream, latest)),
    );
    if (latestChanged) attention = true;
    results.push(
      latestChanged
        ? `new release writes different files (${latestChanged})`
        : 'new release, same files: bump candidate',
    );
  }
  if (pinnedChanged) attention = true;
  rows.push([recipe.id, upstream.package, upstream.version, latest, results.join('; ')]);
}

const table = [
  '| Recipe | Generator | Pinned | Latest | Result |',
  '| --- | --- | --- | --- | --- |',
  ...rows.map((row) => `| ${row.join(' | ')} |`),
].join('\n');
console.log(table);
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(
    process.env.GITHUB_STEP_SUMMARY,
    `## Upstream canary (${process.platform})\n\n${table}\n`,
  );
}
if (attention) {
  console.log(
    '\nAction needed: review the differences, then bump deliberately (see docs/DEVELOPMENT.md).',
  );
  process.exit(1);
}
