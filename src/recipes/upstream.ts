import type { PlanOp, WriteFileOp } from '../core/plan.js';
import { execPackageCommand, type PackageManagerId } from '../core/pm.js';

/**
 * An upstream generator pinned to one exact version (ADR-016). `files` is the
 * sha256 of every file it writes for `args`; generation stops if the output
 * differs. Regenerate with `node scripts/upstream-manifest.mjs <recipe-id>` after a
 * deliberate version change, then re-check the overlay and run the full recipe
 * verification.
 */
export interface Upstream {
  package: string;
  version: string;
  /** Directory, relative to the staging root, that the generator writes into. */
  dir: string;
  /** Every option is passed explicitly so saved user preferences cannot change the output. */
  args: readonly string[];
  files: Readonly<Record<string, string>>;
}

const GENERATE_TIMEOUT_MS = 5 * 60_000;

export function upstreamSpec(upstream: Upstream): string {
  return `${upstream.package}@${upstream.version}`;
}

/** Runs the generator, proves its output is the expected one, then moves it to the project root. */
export function upstreamOps(upstream: Upstream, packageManager: PackageManagerId): PlanOp[] {
  const spec = upstreamSpec(upstream);
  const generate = execPackageCommand(packageManager, spec, [upstream.dir, ...upstream.args]);
  return [
    {
      kind: 'run',
      label: `Generating the base project with ${spec}`,
      file: generate.file,
      args: generate.args,
      timeoutMs: GENERATE_TIMEOUT_MS,
    },
    { kind: 'expect-tree', dir: upstream.dir, source: spec, files: upstream.files },
    { kind: 'hoist', from: upstream.dir },
  ];
}

/** Overlay files that exist upstream replace them; all others must be new. */
export function overlayOps(upstream: Upstream, ops: readonly WriteFileOp[]): WriteFileOp[] {
  return ops.map((op) => (op.path in upstream.files ? { ...op, replace: true } : op));
}

export function removeOps(paths: readonly string[]): PlanOp[] {
  return paths.map((path) => ({ kind: 'remove', path }));
}
