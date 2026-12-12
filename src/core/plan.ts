import { createHash } from 'node:crypto';
import { lstat, readdir, readFile, rename, rm, rmdir } from 'node:fs/promises';
import path from 'node:path';
import { listFiles } from './assets.js';
import { CancelledError, ExternalToolError, PreconditionError } from './errors.js';
import type { ProcessRunner } from './exec.js';
import { replaceFileInside, resolveInside, writeFileInside } from './fs-safe.js';

/**
 * Writes a file. `path` is relative to the project root, using "/". By default the
 * file must not exist yet; with `replace: true` it must already exist (an upstream
 * file being replaced by an overlay), so a replace can never create a stray file.
 */
export interface WriteFileOp {
  kind: 'write';
  path: string;
  content: string | Uint8Array;
  replace?: boolean;
}

/** Runs a program inside the project root (or a subdirectory of it). */
export interface RunCommandOp {
  kind: 'run';
  label: string;
  file: string;
  args: readonly string[];
  cwd?: string;
  timeoutMs?: number;
}

/**
 * Fails unless `dir` contains exactly `files` (relative path → sha256 hex). Used to
 * prove that an upstream generator produced the output an overlay was written for.
 */
export interface ExpectTreeOp {
  kind: 'expect-tree';
  dir: string;
  /** Human-readable origin of the files, e.g. "create-vite@9.4.0". */
  source: string;
  files: Readonly<Record<string, string>>;
}

/**
 * Converts CRLF line endings to LF in every text file under `dir` (files containing a
 * NUL byte count as binary and are left alone). For generators that write the
 * platform's line endings, so their output, and its manifest, is the same everywhere.
 */
export interface NormalizeLineEndingsOp {
  kind: 'normalize-eol';
  dir: string;
}

/** Moves every entry of `from` into the project root (never over an existing entry), then removes `from`. */
export interface HoistOp {
  kind: 'hoist';
  from: string;
}

/** Deletes an existing regular file, and any parent directories that become empty. */
export interface RemoveFileOp {
  kind: 'remove';
  path: string;
}

export type PlanOp =
  WriteFileOp | RunCommandOp | NormalizeLineEndingsOp | ExpectTreeOp | HoistOp | RemoveFileOp;

/** Ordered list of side effects. Building a plan must not touch the filesystem. */
export interface Plan {
  ops: PlanOp[];
}

export function describeOp(op: PlanOp): string {
  switch (op.kind) {
    case 'write':
      return `${op.replace ? 'replace' : 'create '} ${op.path}`;
    case 'run':
      return `run     ${[op.file, ...op.args].join(' ')}`;
    case 'normalize-eol':
      return `convert ${op.dir}/ line endings to LF`;
    case 'expect-tree':
      return `check   ${op.dir}/ matches ${op.source} (${Object.keys(op.files).length} files)`;
    case 'hoist':
      return `move    ${op.from}/* to the project root`;
    case 'remove':
      return `remove  ${op.path}`;
  }
}

export function describePlan(plan: Plan): string[] {
  return plan.ops.map(describeOp);
}

export interface ExecuteOptions {
  root: string;
  runner: ProcessRunner;
  signal?: AbortSignal;
  onStep?: (description: string) => void;
}

function sha256(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

/** `content` with CRLF turned into LF, or undefined when it is binary or has no CRLF. */
export function crlfToLf(content: Uint8Array): Uint8Array | undefined {
  const buffer = Buffer.from(content.buffer, content.byteOffset, content.byteLength);
  if (buffer.includes(0) || !buffer.includes('\r\n')) return undefined;
  return Buffer.from(buffer.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
}

async function isRegularFile(target: string): Promise<boolean> {
  try {
    return (await lstat(target)).isFile();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
    throw error;
  }
}

async function normalizeLineEndings(root: string, op: NormalizeLineEndingsOp): Promise<void> {
  const dir = await resolveInside(root, op.dir);
  for (const file of await listFiles(dir)) {
    const converted = crlfToLf(await readFile(path.join(dir, file)));
    if (converted) await replaceFileInside(root, `${op.dir}/${file}`, converted);
  }
}

async function expectTree(root: string, op: ExpectTreeOp): Promise<void> {
  const dir = await resolveInside(root, op.dir);
  const actual = new Map<string, string>();
  for (const file of await listFiles(dir)) {
    actual.set(file, sha256(await readFile(path.join(dir, file))));
  }
  const expected = Object.entries(op.files);
  const missing = expected.filter(([file]) => !actual.has(file)).map(([file]) => file);
  const changed = expected
    .filter(([file, hash]) => actual.has(file) && actual.get(file) !== hash)
    .map(([file]) => file);
  const unexpected = [...actual.keys()].filter((file) => !(file in op.files));
  if (missing.length + changed.length + unexpected.length === 0) return;
  const details = [
    missing.length > 0 ? `missing: ${missing.join(', ')}` : '',
    changed.length > 0 ? `changed: ${changed.join(', ')}` : '',
    unexpected.length > 0 ? `unexpected: ${unexpected.join(', ')}` : '',
  ].filter(Boolean);
  throw new PreconditionError(
    `${op.source} produced different files than the ones this StackJoist version was tested with (${details.join('; ')}).`,
    'Nothing was created. Please report this at https://github.com/stackjoist/stackjoist/issues together with the output of "stackjoist doctor".',
  );
}

async function hoist(root: string, op: HoistOp): Promise<void> {
  const from = await resolveInside(root, op.from);
  for (const entry of await readdir(from)) {
    const target = await resolveInside(root, entry);
    const exists = await lstat(target).then(
      () => true,
      (error: unknown) => {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false;
        throw error;
      },
    );
    if (exists) {
      throw new PreconditionError(`Cannot move ${op.from}/${entry}: ${entry} already exists.`);
    }
    await rename(path.join(from, entry), target);
  }
  await rmdir(from);
}

async function write(root: string, op: WriteFileOp): Promise<void> {
  if (!op.replace) {
    await writeFileInside(root, op.path, op.content);
    return;
  }
  if (!(await isRegularFile(await resolveInside(root, op.path)))) {
    throw new PreconditionError(`Cannot replace ${op.path}: it does not exist.`);
  }
  await replaceFileInside(root, op.path, op.content);
}

async function remove(root: string, op: RemoveFileOp): Promise<void> {
  const target = await resolveInside(root, op.path);
  if (!(await isRegularFile(target))) {
    throw new PreconditionError(`Cannot remove ${op.path}: it is not an existing file.`);
  }
  await rm(target);
  // Also remove parent directories the removal left empty, never the root itself.
  let dir = path.dirname(target);
  while (path.relative(root, dir) !== '' && (await readdir(dir)).length === 0) {
    await rmdir(dir);
    dir = path.dirname(dir);
  }
}

export async function executePlan(plan: Plan, options: ExecuteOptions): Promise<void> {
  const { root, runner, signal, onStep } = options;
  for (const op of plan.ops) {
    if (signal?.aborted) throw new CancelledError();
    switch (op.kind) {
      case 'write':
        await write(root, op);
        break;
      case 'remove':
        await remove(root, op);
        break;
      case 'hoist':
        await hoist(root, op);
        break;
      case 'normalize-eol':
        await normalizeLineEndings(root, op);
        break;
      case 'expect-tree':
        await expectTree(root, op);
        break;
      case 'run': {
        onStep?.(op.label);
        const cwd = op.cwd === undefined ? root : await resolveInside(root, op.cwd);
        const result = await runner.run(op.file, op.args, {
          cwd,
          ...(op.timeoutMs === undefined ? {} : { timeoutMs: op.timeoutMs }),
          ...(signal === undefined ? {} : { signal }),
        });
        if (result.cancelled) throw new CancelledError();
        if (result.failed) {
          throw new ExternalToolError(
            `${op.label} failed: ${result.message}`,
            [op.file, ...op.args].join(' '),
            `${result.stdout}\n${result.stderr}`.trim(),
          );
        }
        break;
      }
    }
  }
}
