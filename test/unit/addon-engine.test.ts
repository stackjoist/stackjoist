import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyAddon, hasWork, planAddon } from '../../src/addons/engine.js';
import type { Addon, FileChange } from '../../src/addons/types.js';
import { readState } from '../../src/core/state.js';
import { tempDir } from '../helpers.js';

function fakeAddon(version = '1.0.0'): Addon {
  return {
    id: 'fake',
    title: 'Fake',
    description: 'test',
    version,
    incompatibility: () => undefined,
    changes: () => Promise.resolve([]),
    verify: () => Promise.resolve([]),
    limitations: [],
    nextSteps: [],
  };
}

const managed = (content: string): FileChange => ({ kind: 'managed', path: 'cfg/a.txt', content });

async function install(root: string, changes: FileChange[], version = '1.0.0') {
  const plan = await planAddon(root, fakeAddon(version), changes);
  if (hasWork(plan)) await applyAddon(root, plan);
  return plan;
}

const read = (root: string, p: string) => readFile(path.join(root, p), 'utf8');

describe('add-on engine', () => {
  it('creates files, records hashes, and is a no-op the second time', async () => {
    const root = await tempDir();
    const first = await install(root, [managed('v1')]);
    expect(first.changes.map((c) => c.action)).toEqual(['create']);
    expect(await read(root, 'cfg/a.txt')).toBe('v1');
    const state = await readState(root);
    expect(state.files['cfg/a.txt']?.addon).toBe('fake');
    expect(state.addons['fake']?.version).toBe('1.0.0');

    const stateText = await read(root, '.stackjoist/state.json');
    const second = await planAddon(root, fakeAddon(), [managed('v1')]);
    expect(second.changes.map((c) => c.action)).toEqual(['unchanged']);
    expect(hasWork(second)).toBe(false);
    expect(await read(root, '.stackjoist/state.json')).toBe(stateText);
  });

  it('updates a managed file the user has not edited, keeping a backup', async () => {
    const root = await tempDir();
    await install(root, [managed('v1')]);
    const plan = await planAddon(root, fakeAddon('1.1.0'), [managed('v2')]);
    expect(plan.changes[0]?.action).toBe('update');
    const result = await applyAddon(root, plan);
    expect(await read(root, 'cfg/a.txt')).toBe('v2');
    expect(result.backups).toHaveLength(1);
    expect(await read(root, result.backups[0] ?? '')).toBe('v1');
  });

  it('never overwrites a managed file the user edited: writes a sidecar instead', async () => {
    const root = await tempDir();
    await install(root, [managed('v1')]);
    await writeFile(path.join(root, 'cfg/a.txt'), 'my edits');
    const plan = await planAddon(root, fakeAddon('1.1.0'), [managed('v2')]);
    expect(plan.changes[0]?.action).toBe('sidecar');
    await applyAddon(root, plan);
    expect(await read(root, 'cfg/a.txt')).toBe('my edits');
    expect(await read(root, 'cfg/a.txt.stackjoist-new')).toBe('v2');
    // The recorded hash still describes v1, so the next update still sees the user edit.
    const again = await planAddon(root, fakeAddon('1.2.0'), [managed('v3')]);
    expect(again.changes[0]?.action).toBe('sidecar');
  });

  it('leaves a sidecar that already holds the new version alone until the add-on changes', async () => {
    const root = await tempDir();
    await install(root, [managed('v1')]);
    await writeFile(path.join(root, 'cfg/a.txt'), 'my edits');
    await install(root, [managed('v2')], '1.1.0');

    const again = await planAddon(root, fakeAddon('1.1.0'), [managed('v2')]);
    expect(again.changes[0]).toMatchObject({
      action: 'sidecar',
      reason: 'you edited this file; the new version is already in cfg/a.txt.stackjoist-new',
    });
    expect(again.changes[0]?.write).toBeUndefined();
    expect(hasWork(again)).toBe(false);
    const result = await applyAddon(root, again);
    expect(result).toMatchObject({ written: [], backups: [] });
    expect(await read(root, 'cfg/a.txt')).toBe('my edits');

    // A sidecar the user changed, or a newer add-on version, is written again.
    await writeFile(path.join(root, 'cfg/a.txt.stackjoist-new'), 'half merged');
    const changed = await planAddon(root, fakeAddon('1.1.0'), [managed('v2')]);
    expect(changed.changes[0]?.write).toEqual({ path: 'cfg/a.txt.stackjoist-new', content: 'v2' });
    await applyAddon(root, changed);
    const newer = await planAddon(root, fakeAddon('1.2.0'), [managed('v3')]);
    expect(newer.changes[0]?.write).toEqual({ path: 'cfg/a.txt.stackjoist-new', content: 'v3' });
    expect(hasWork(newer)).toBe(true);
  });

  it('reports an unmanaged, different file as a conflict', async () => {
    const root = await tempDir();
    await mkdir(path.join(root, 'cfg'));
    await writeFile(path.join(root, 'cfg/a.txt'), 'theirs');
    const plan = await planAddon(root, fakeAddon(), [managed('ours')]);
    expect(plan.changes[0]).toMatchObject({
      action: 'conflict',
      write: { path: 'cfg/a.txt.stackjoist-new' },
    });
  });

  it('adopts an identical unmanaged file without rewriting it', async () => {
    const root = await tempDir();
    await mkdir(path.join(root, 'cfg'));
    await writeFile(path.join(root, 'cfg/a.txt'), 'same');
    const plan = await install(root, [managed('same')]);
    expect(plan.changes[0]?.action).toBe('adopt');
    expect((await readState(root)).files['cfg/a.txt']).toBeDefined();
  });

  it('merges into user files with a backup, and reports merges that cannot be done', async () => {
    const root = await tempDir();
    await writeFile(path.join(root, 'notes.txt'), 'user\n');
    const append: FileChange = {
      kind: 'merge',
      path: 'notes.txt',
      description: 'append line',
      edit: (c) => (c?.includes('added') ? c : `${c ?? ''}added\n`),
    };
    const plan = await planAddon(root, fakeAddon(), [append]);
    expect(plan.changes[0]?.action).toBe('merge');
    const result = await applyAddon(root, plan);
    expect(await read(root, 'notes.txt')).toBe('user\nadded\n');
    expect(await read(root, result.backups[0] ?? '')).toBe('user\n');

    const broken: FileChange = {
      kind: 'merge',
      path: 'notes.txt',
      description: 'x',
      edit: () => {
        throw new Error('cannot parse');
      },
    };
    const failed = await planAddon(root, fakeAddon(), [broken]);
    expect(failed.changes[0]).toMatchObject({ action: 'conflict', reason: 'cannot parse' });
    expect(failed.changes[0]?.write).toBeUndefined();
  });

  it('keeps backups out of git', async () => {
    const root = await tempDir();
    await install(root, [managed('v1')]);
    expect(await read(root, '.stackjoist/.gitignore')).toBe('backups/\n');
    expect(await readdir(path.join(root, '.stackjoist'))).toContain('state.json');
  });

  it('refuses paths that escape the project', async () => {
    const root = await tempDir();
    await expect(
      planAddon(root, fakeAddon(), [{ kind: 'managed', path: '../evil.txt', content: 'x' }]),
    ).rejects.toThrow(/outside/);
  });

  describe('marker blocks', () => {
    const block = (content: string): FileChange => ({
      kind: 'block',
      path: 'AGENTS.md',
      id: 'policy',
      content,
    });

    it('tracks only the block, so text around it can change freely', async () => {
      const root = await tempDir();
      await writeFile(path.join(root, 'AGENTS.md'), '# Theirs\n');
      const first = await install(root, [block('v1')]);
      expect(first.changes[0]?.action).toBe('merge');
      expect((await readState(root)).files['AGENTS.md']).toMatchObject({ block: 'policy' });

      await writeFile(path.join(root, 'AGENTS.md'), `${await read(root, 'AGENTS.md')}more\n`);
      const same = await planAddon(root, fakeAddon(), [block('v1')]);
      expect(same.changes[0]?.action).toBe('unchanged');

      const next = await install(root, [block('v2')], '1.1.0');
      expect(next.changes[0]?.action).toBe('update');
      expect(await read(root, 'AGENTS.md')).toBe(
        '<!-- BEGIN:stackjoist-policy -->\nv2\n<!-- END:stackjoist-policy -->\n\n# Theirs\nmore\n',
      );
    });

    it('adopts an identical untracked block, and refuses a different one', async () => {
      const root = await tempDir();
      const text = '<!-- BEGIN:stackjoist-policy -->\nv1\n<!-- END:stackjoist-policy -->\n';
      await writeFile(path.join(root, 'AGENTS.md'), text);
      expect((await planAddon(root, fakeAddon(), [block('v1')])).changes[0]?.action).toBe('adopt');
      const other = await planAddon(root, fakeAddon(), [block('v2')]);
      expect(other.changes[0]).toMatchObject({
        action: 'conflict',
        write: { path: 'AGENTS.md.stackjoist-new' },
      });
    });

    it('moves an unedited whole-file install from an earlier version into the block', async () => {
      const root = await tempDir();
      await install(root, [{ kind: 'managed', path: 'AGENTS.md', content: 'old policy\n' }]);
      const plan = await planAddon(root, fakeAddon('1.1.0'), [block('new policy')]);
      expect(plan.changes[0]?.action).toBe('update');
      await applyAddon(root, plan);
      expect(await read(root, 'AGENTS.md')).toBe(
        '<!-- BEGIN:stackjoist-policy -->\nnew policy\n<!-- END:stackjoist-policy -->\n',
      );
    });

    it('writes the sidecar for an edited block once, then reports it as pending', async () => {
      const root = await tempDir();
      await install(root, [block('v1')]);
      const edited = (await read(root, 'AGENTS.md')).replace('v1', 'v1 edited');
      await writeFile(path.join(root, 'AGENTS.md'), edited);
      const first = await install(root, [block('v2')], '1.1.0');
      expect(first.changes[0]?.write?.path).toBe('AGENTS.md.stackjoist-new');

      const again = await planAddon(root, fakeAddon('1.1.0'), [block('v2')]);
      expect(again.changes[0]).toMatchObject({
        action: 'sidecar',
        reason:
          'you edited the StackJoist block; the new version is already in AGENTS.md.stackjoist-new',
      });
      expect(hasWork(again)).toBe(false);
      expect(await read(root, 'AGENTS.md')).toBe(edited);
    });

    it('never touches an edited whole-file install from an earlier version', async () => {
      const root = await tempDir();
      await install(root, [{ kind: 'managed', path: 'AGENTS.md', content: 'old policy\n' }]);
      await writeFile(path.join(root, 'AGENTS.md'), 'old policy\nplus my notes\n');
      const plan = await planAddon(root, fakeAddon('1.1.0'), [block('new policy')]);
      expect(plan.changes[0]).toMatchObject({
        action: 'conflict',
        write: { path: 'AGENTS.md.stackjoist-new' },
      });
    });
  });
});
