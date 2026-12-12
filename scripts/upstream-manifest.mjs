// Prints the file manifest (path -> sha256) of a recipe's pinned upstream generator,
// for pasting into src/recipes/<id>/upstream.ts after a deliberate version change.
// Usage: pnpm build && node scripts/upstream-manifest.mjs vite-react [--version x.y.z]
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { execa } from 'execa';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { version: { type: 'string' } },
});
const id = positionals[0];
if (!id) {
  console.error('Usage: node scripts/upstream-manifest.mjs <recipe-id> [--version x.y.z]');
  process.exit(2);
}
const { UPSTREAM } = await import(
  new URL(`../dist/recipes/${id}/upstream.js`, import.meta.url).href
);
const { listFiles } = await import(new URL('../dist/core/assets.js', import.meta.url).href);
const { crlfToLf } = await import(new URL('../dist/core/plan.js', import.meta.url).href);
const { upstreamArgs } = await import(new URL('../dist/recipes/upstream.js', import.meta.url).href);
const version = values.version ?? UPSTREAM.version;

const work = await mkdtemp(path.join(os.tmpdir(), 'stackjoist-upstream-'));
try {
  await execa(
    'npm',
    ['exec', '--yes', '--', `${UPSTREAM.package}@${version}`, ...upstreamArgs(UPSTREAM)],
    { cwd: work, stdin: 'ignore', stderr: 'inherit' },
  );
  const dir = path.join(work, UPSTREAM.dir);
  const manifest = {};
  for (const file of await listFiles(dir)) {
    const content = await readFile(path.join(dir, file));
    const normalized = UPSTREAM.normalizeLineEndings ? crlfToLf(content) : undefined;
    manifest[file] = createHash('sha256')
      .update(normalized ?? content)
      .digest('hex');
  }
  console.log(`// ${UPSTREAM.package}@${version}`);
  console.log(JSON.stringify(manifest, null, 2));
} finally {
  await rm(work, { recursive: true, force: true });
}
