// Shared by upstream-manifest.mjs and upstream-canary.mjs: runs a recipe's upstream
// generator at a given version in a temp directory and hashes what it writes, exactly as
// `create` checks it (see src/recipes/upstream.ts). Needs `pnpm build` first.
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execa } from 'execa';

const dist = (file) => new URL(`../../dist/${file}`, import.meta.url).href;

/** The pinned `UPSTREAM` of a recipe, or undefined for recipes without one. */
export async function loadUpstream(recipeId) {
  try {
    return (await import(dist(`recipes/${recipeId}/upstream.js`))).UPSTREAM;
  } catch (error) {
    if (error?.code === 'ERR_MODULE_NOT_FOUND') return undefined;
    throw error;
  }
}

/**
 * path -> sha256 of every file the generator writes. Uses an empty npm cache: a cached
 * generator keeps its old dependencies and would hide a change that new users get.
 */
export async function generateManifest(upstream) {
  const { listFiles } = await import(dist('core/assets.js'));
  const { crlfToLf } = await import(dist('core/plan.js'));
  const { upstreamCommand } = await import(dist('recipes/upstream.js'));
  const work = await mkdtemp(path.join(os.tmpdir(), 'stackjoist-upstream-'));
  try {
    const { file: command, args } = upstreamCommand(upstream, 'npm');
    await execa(command, args, {
      cwd: work,
      env: { npm_config_cache: path.join(work, '.npm-cache') },
      stdin: 'ignore',
      stderr: 'inherit',
    });
    const dir = path.join(work, upstream.dir);
    const manifest = {};
    for (const file of await listFiles(dir)) {
      const content = await readFile(path.join(dir, file));
      const normalized = upstream.normalizeLineEndings ? crlfToLf(content) : undefined;
      manifest[file] = createHash('sha256')
        .update(normalized ?? content)
        .digest('hex');
    }
    return manifest;
  } finally {
    await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  }
}

/** The same generator with every pinned package at its latest version. */
export async function latestUpstream(upstream) {
  const latest = async (name) =>
    (await execa('npm', ['view', `${name}@latest`, 'version'], { stdin: 'ignore' })).stdout.trim();
  const version = await latest(upstream.package);
  if (!upstream.pinned) return { ...upstream, version };
  const packages = {};
  for (const name of Object.keys(upstream.pinned.packages)) packages[name] = await latest(name);
  return { ...upstream, version, pinned: { ...upstream.pinned, packages } };
}

/** `12.0.15`, or `12.0.15 (@nestjs/schematics 12.0.17)` with pinned packages. */
export function describeVersions({ version, pinned }) {
  if (!pinned) return version;
  const packages = Object.entries(pinned.packages).map((entry) => entry.join(' '));
  return `${version} (${packages.join(', ')})`;
}

/** Files that differ between two manifests. */
export function diffManifests(expected, actual) {
  return {
    missing: Object.keys(expected).filter((f) => !(f in actual)),
    added: Object.keys(actual).filter((f) => !(f in expected)),
    changed: Object.keys(expected).filter((f) => f in actual && actual[f] !== expected[f]),
  };
}
