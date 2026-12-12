import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CancelledError, ExternalToolError, PreconditionError } from '../../src/core/errors.js';
import { crlfToLf, describePlan, executePlan, type Plan } from '../../src/core/plan.js';
import { failResult, fakeRunner, tempDir } from '../helpers.js';

const plan: Plan = {
  ops: [
    { kind: 'write', path: 'package.json', content: '{}' },
    { kind: 'run', label: 'Generate', file: 'gen', args: ['--flag', 'value with spaces'] },
    { kind: 'write', path: 'src/index.ts', content: 'export {};' },
  ],
};

describe('describePlan', () => {
  it('lists every operation in order', () => {
    expect(describePlan(plan)).toEqual([
      'create  package.json',
      'run     gen --flag value with spaces',
      'create  src/index.ts',
    ]);
  });
});

describe('executePlan', () => {
  it('writes files and runs commands in order inside the root', async () => {
    const root = await tempDir();
    const runner = fakeRunner();
    await executePlan(plan, { root, runner });
    expect(await readFile(path.join(root, 'src', 'index.ts'), 'utf8')).toBe('export {};');
    expect(runner.calls).toHaveLength(1);
    expect(runner.calls[0]?.args).toEqual(['--flag', 'value with spaces']);
    expect(runner.calls[0]?.options.cwd).toBe(root);
  });

  it('turns a failed command into an ExternalToolError', async () => {
    const root = await tempDir();
    await expect(
      executePlan(plan, { root, runner: fakeRunner(() => failResult('generator crashed')) }),
    ).rejects.toThrow(ExternalToolError);
  });

  it('stops before the next operation once aborted', async () => {
    const root = await tempDir();
    const controller = new AbortController();
    controller.abort();
    await expect(
      executePlan(plan, { root, runner: fakeRunner(), signal: controller.signal }),
    ).rejects.toThrow(CancelledError);
  });

  it('rejects a command cwd outside the root', async () => {
    const root = await tempDir();
    const bad: Plan = { ops: [{ kind: 'run', label: 'x', file: 'x', args: [], cwd: '../' }] };
    await expect(executePlan(bad, { root, runner: fakeRunner() })).rejects.toThrow(/outside/);
  });
});

describe('upstream overlay operations', () => {
  const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

  async function upstream(files: Record<string, string>): Promise<string> {
    const root = await tempDir();
    for (const [file, content] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(root, 'up', file)), { recursive: true });
      await writeFile(path.join(root, 'up', file), content);
    }
    return root;
  }

  const expected = (files: Record<string, string>) =>
    Object.fromEntries(Object.entries(files).map(([file, text]) => [file, sha256(text)]));

  it('checks, hoists, replaces and removes', async () => {
    const files = { 'a.txt': 'a', 'src/old.css': 'x', 'src/main.ts': 'm' };
    const root = await upstream(files);
    await executePlan(
      {
        ops: [
          { kind: 'expect-tree', dir: 'up', source: 'gen@1.0.0', files: expected(files) },
          { kind: 'hoist', from: 'up' },
          { kind: 'write', path: 'a.txt', content: 'A', replace: true },
          { kind: 'remove', path: 'src/old.css' },
        ],
      },
      { root, runner: fakeRunner() },
    );
    expect(await readFile(path.join(root, 'a.txt'), 'utf8')).toBe('A');
    expect(await readFile(path.join(root, 'src', 'main.ts'), 'utf8')).toBe('m');
    expect(existsSync(path.join(root, 'up'))).toBe(false);
    expect(existsSync(path.join(root, 'src', 'old.css'))).toBe(false);
  });

  it('converts CRLF to LF before the check, leaving binary files alone', async () => {
    const binary = Buffer.from([0x00, 0x0d, 0x0a, 0x01]);
    const root = await upstream({ 'a.txt': 'one\r\ntwo\r\n', 'b.txt': 'lf\n' });
    await writeFile(path.join(root, 'up', 'icon.ico'), binary);
    await executePlan(
      {
        ops: [
          { kind: 'normalize-eol', dir: 'up' },
          {
            kind: 'expect-tree',
            dir: 'up',
            source: 'gen@1.0.0',
            files: {
              ...expected({ 'a.txt': 'one\ntwo\n', 'b.txt': 'lf\n' }),
              'icon.ico': createHash('sha256').update(binary).digest('hex'),
            },
          },
        ],
      },
      { root, runner: fakeRunner() },
    );
    expect(await readFile(path.join(root, 'up', 'a.txt'), 'utf8')).toBe('one\ntwo\n');
    expect(await readFile(path.join(root, 'up', 'icon.ico'))).toEqual(binary);
  });

  it('crlfToLf changes only text with CRLF', () => {
    expect(Buffer.from(crlfToLf(Buffer.from('a\r\nb\rc\n')) ?? []).toString()).toBe('a\nb\rc\n');
    expect(crlfToLf(Buffer.from('a\nb'))).toBeUndefined();
    expect(crlfToLf(Buffer.from([0, 13, 10]))).toBeUndefined();
    // Multi-byte UTF-8 survives the conversion unchanged.
    expect(Buffer.from(crlfToLf(Buffer.from('বাংলা\r\n')) ?? []).toString()).toBe('বাংলা\n');
  });

  it('removes directories a removal leaves empty', async () => {
    const root = await upstream({ 'assets/img/logo.svg': '<svg/>' });
    await executePlan(
      {
        ops: [
          { kind: 'hoist', from: 'up' },
          { kind: 'remove', path: 'assets/img/logo.svg' },
        ],
      },
      { root, runner: fakeRunner() },
    );
    expect(existsSync(path.join(root, 'assets'))).toBe(false);
    expect(existsSync(root)).toBe(true);
  });

  it.each([
    ['changed', { 'a.txt': 'changed' }, /changed: a\.txt/],
    ['missing', {}, /missing: a\.txt/],
    ['unexpected', { 'a.txt': 'a', 'b.txt': 'b' }, /unexpected: b\.txt/],
  ])('refuses %s upstream output', async (_case, actual, message) => {
    const root = await upstream(actual);
    await mkdir(path.join(root, 'up'), { recursive: true });
    const op = {
      kind: 'expect-tree',
      dir: 'up',
      source: 'gen@1.0.0',
      files: expected({ 'a.txt': 'a' }),
    } as const;
    const error = await executePlan({ ops: [op] }, { root, runner: fakeRunner() }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(PreconditionError);
    expect((error as Error).message).toMatch(message);
    expect((error as Error).message).toContain('gen@1.0.0');
  });

  it('never hoists over an existing entry', async () => {
    const root = await upstream({ 'a.txt': 'upstream' });
    await writeFile(path.join(root, 'a.txt'), 'ours');
    await expect(
      executePlan({ ops: [{ kind: 'hoist', from: 'up' }] }, { root, runner: fakeRunner() }),
    ).rejects.toThrow(/already exists/);
    expect(await readFile(path.join(root, 'a.txt'), 'utf8')).toBe('ours');
  });

  it('refuses to replace or remove a file that does not exist', async () => {
    const root = await tempDir();
    await expect(
      executePlan(
        { ops: [{ kind: 'write', path: 'x.txt', content: 'x', replace: true }] },
        { root, runner: fakeRunner() },
      ),
    ).rejects.toThrow(/Cannot replace x\.txt/);
    expect(existsSync(path.join(root, 'x.txt'))).toBe(false);
    await expect(
      executePlan({ ops: [{ kind: 'remove', path: 'x.txt' }] }, { root, runner: fakeRunner() }),
    ).rejects.toThrow(/Cannot remove x\.txt/);
  });

  it('describes every operation kind', () => {
    expect(
      describePlan({
        ops: [
          { kind: 'normalize-eol', dir: 'up' },
          { kind: 'expect-tree', dir: 'up', source: 'gen@1.0.0', files: { a: 'h' } },
          { kind: 'hoist', from: 'up' },
          { kind: 'write', path: 'a', content: '', replace: true },
          { kind: 'remove', path: 'b' },
        ],
      }),
    ).toEqual([
      'convert up/ line endings to LF',
      'check   up/ matches gen@1.0.0 (1 files)',
      'move    up/* to the project root',
      'replace a',
      'remove  b',
    ]);
  });
});
