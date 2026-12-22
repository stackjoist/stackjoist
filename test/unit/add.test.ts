import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { POLICY_BLOCK } from '../../src/addons/ai-workflows/addon.js';
import { joinPolicy, REFERENCE_PATH } from '../../src/addons/ai-workflows/policy.js';
import { findBlock } from '../../src/addons/blocks.js';
import { addons } from '../../src/addons/registry.js';
import type { Addon } from '../../src/addons/types.js';
import { ASSETS_ROOT } from '../../src/core/assets.js';
import { runAdd } from '../../src/commands/add.js';
import { PreconditionError, UsageError } from '../../src/core/errors.js';
import { fakeRunner, makeContext, okResult, scriptedPrompter, tempDir } from '../helpers.js';

async function project(files: Record<string, string> = {}) {
  const root = await tempDir();
  await writeFile(
    path.join(root, 'package.json'),
    '{"name":"demo","scripts":{"test":"vitest run"}}',
  );
  for (const [file, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), content);
  }
  return root;
}

const opts = { id: 'ai-workflows', dryRun: false, yes: true };

describe('runAdd', () => {
  it('rejects unknown add-ons and lists the available ones', async () => {
    const error = await runAdd(
      { ...opts, id: 'nope' },
      makeContext({ cwd: await project() }),
      addons,
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UsageError);
    expect((error as UsageError).hint).toContain('ai-workflows');
  });

  it('refuses directories that are not projects', async () => {
    await expect(runAdd(opts, makeContext({ cwd: await tempDir() }), addons)).rejects.toThrow(
      /does not look like a project/,
    );
  });

  it('dry run lists changes and writes nothing', async () => {
    const root = await project();
    const ctx = makeContext({ cwd: root });
    await runAdd({ ...opts, dryRun: true }, ctx, addons);
    expect(await readdir(root)).toEqual(['package.json']);
    expect(ctx.output.results[0]).toMatchObject({ ok: true, dryRun: true });
  });

  it('installs the AI workflow, passes its checks, and is a no-op the second time', async () => {
    const root = await project();
    const ctx = makeContext({ cwd: root });
    await runAdd(opts, ctx, addons);
    const result = ctx.output.results[0] as { ok: boolean; checks: Array<{ status: string }> };
    expect(result.ok).toBe(true);
    expect(result.checks.filter((c) => c.status === 'FAIL')).toEqual([]);
    expect(await readFile(path.join(root, 'CLAUDE.md'), 'utf8')).toBe('@AGENTS.md\n');
    expect(await readdir(path.join(root, '.claude', 'skills'))).toHaveLength(12);
    // ADR-022: AGENTS.md holds the core, the reference file the rest; together, the owner policy.
    const agentsMd = await readFile(path.join(root, 'AGENTS.md'), 'utf8');
    const block = findBlock(agentsMd, POLICY_BLOCK);
    expect(block.kind).toBe('found');
    expect(Buffer.byteLength(agentsMd)).toBeLessThan(20_000);
    const reference = await readFile(path.join(root, REFERENCE_PATH), 'utf8');
    const source = await readFile(path.join(ASSETS_ROOT, 'ai', 'AGENTS.md'), 'utf8');
    expect(joinPolicy({ core: block.kind === 'found' ? block.body : '', reference })).toBe(
      source.replace(/\r\n/g, '\n').replace(/\n+$/, ''),
    );

    const again = makeContext({ cwd: root });
    await runAdd(opts, again, addons);
    expect(again.output.results[0]).toMatchObject({ upToDate: true });
  });

  it('installs for Codex: shared skills, TOML agents and hooks; checks pass (ADR-023)', async () => {
    const root = await project({
      '.codex/hooks.json': JSON.stringify({
        hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] },
      }),
    });
    const codexOpts = { ...opts, targets: ['codex'] };
    const ctx = makeContext({ cwd: root });
    await runAdd(codexOpts, ctx, addons);
    const result = ctx.output.results[0] as {
      ok: boolean;
      checks: Array<{ name: string; status: string }>;
    };
    expect(result.ok).toBe(true);
    expect(result.checks.filter((c) => c.status === 'FAIL')).toEqual([]);
    // Codex only: no Claude Code files, the policy still goes to AGENTS.md.
    expect(await readdir(root)).not.toContain('.claude');
    expect(await readdir(root)).not.toContain('CLAUDE.md');
    expect(await readdir(root)).toContain('AGENTS.md');
    expect(await readdir(path.join(root, '.agents', 'skills'))).toHaveLength(12);
    const orchestrate = await readFile(
      path.join(root, '.agents/skills/orchestrate/SKILL.md'),
      'utf8',
    );
    expect(orchestrate).not.toContain('$ARGUMENTS');
    expect(
      await readFile(path.join(root, '.agents/skills/orchestrate/agents/openai.yaml'), 'utf8'),
    ).toContain('allow_implicit_invocation: false');
    expect((await readdir(path.join(root, '.codex', 'agents'))).sort()).toEqual([
      'code-reviewer.toml',
      'implementer.toml',
      'planner.toml',
      'security-reviewer.toml',
      'test-engineer.toml',
      'ui-reviewer.toml',
    ]);
    expect((await readdir(path.join(root, '.codex', 'hooks'))).sort()).toEqual([
      'stackjoist-bash-guard.mjs',
      'stackjoist-file-guard.mjs',
      'stackjoist-session-start.mjs',
    ]);
    const hooks = JSON.parse(await readFile(path.join(root, '.codex/hooks.json'), 'utf8')) as {
      hooks: Record<string, unknown[]>;
    };
    expect(hooks.hooks['Stop']).toHaveLength(1);
    expect(hooks.hooks['PreToolUse']).toHaveLength(2);

    const again = makeContext({ cwd: root });
    await runAdd(codexOpts, again, addons);
    expect(again.output.results[0]).toMatchObject({ upToDate: true });

    // The checks notice a removed agent and hooks.json without StackJoist's hooks.
    const addon = addons.find((a) => a.id === 'ai-workflows');
    await rm(path.join(root, '.codex/agents/planner.toml'));
    await writeFile(path.join(root, '.codex/hooks.json'), '{"hooks":{}}');
    const failed = (await addon?.verify(root, ['codex']))?.filter((c) => c.status === 'FAIL');
    expect(failed?.map((c) => c.detail)).toEqual([
      '.codex/agents/planner.toml is missing',
      expect.stringContaining('no StackJoist PreToolUse hook'),
    ]);
  });

  it('installs for Antigravity: shared skills and subagents, no hooks (ADR-023)', async () => {
    const root = await project();
    const ctx = makeContext({ cwd: root });
    await runAdd({ ...opts, targets: ['antigravity'] }, ctx, addons);
    const result = ctx.output.results[0] as {
      ok: boolean;
      checks: Array<{ name: string; status: string }>;
    };
    expect(result.ok).toBe(true);
    expect(result.checks.filter((c) => c.status === 'FAIL')).toEqual([]);
    expect(result.checks.map((c) => c.name)).toContain('Antigravity agents (.agents/agents)');
    expect((await readdir(root)).sort()).toEqual([
      '.agents',
      '.stackjoist',
      'AGENTS.md',
      'docs',
      'package.json',
    ]);
    expect((await readdir(path.join(root, '.agents'))).sort()).toEqual(['agents', 'skills']);
    expect(await readdir(path.join(root, '.agents', 'agents'))).toHaveLength(6);
    // Codex's openai.yaml is only written when Codex is chosen.
    expect(await readdir(path.join(root, '.agents/skills/orchestrate'))).toEqual(['SKILL.md']);
    expect(await readFile(path.join(root, '.agents/agents/planner.md'), 'utf8')).toMatch(
      /^---\nname: planner\ndescription: ".*"\ntools: \[read_file\]\nmodel: inherit\n---\n/,
    );
  });

  it('keeps an existing CLAUDE.md and only adds the import line', async () => {
    const root = await project({ 'CLAUDE.md': '# Team notes\n' });
    await runAdd(opts, makeContext({ cwd: root }), addons);
    expect(await readFile(path.join(root, 'CLAUDE.md'), 'utf8')).toBe(
      '# Team notes\n\n@AGENTS.md\n',
    );
  });

  it('refuses conflicts under --yes and leaves files untouched', async () => {
    const root = await project({ '.claude/agents/planner.md': '# Our own planner\n' });
    await expect(runAdd(opts, makeContext({ cwd: root }), addons)).rejects.toThrow(
      PreconditionError,
    );
    expect(await readFile(path.join(root, '.claude/agents/planner.md'), 'utf8')).toBe(
      '# Our own planner\n',
    );
    expect(await readdir(root)).toEqual(['.claude', 'package.json']);
  });

  it('after interactive confirmation writes conflicting versions as sidecars', async () => {
    const root = await project({ '.claude/agents/planner.md': '# Our own planner\n' });
    const ctx = makeContext({ cwd: root, prompter: scriptedPrompter([['claude-code'], true]) });
    await runAdd({ ...opts, yes: false }, ctx, addons).catch(() => undefined);
    expect(await readFile(path.join(root, '.claude/agents/planner.md'), 'utf8')).toBe(
      '# Our own planner\n',
    );
    expect(await readdir(path.join(root, '.claude/agents'))).toContain('planner.md.stackjoist-new');
  });

  it('puts the policy block on top of an existing AGENTS.md and keeps the rest', async () => {
    const theirs =
      '<!-- BEGIN:nextjs-agent-rules -->\nNext.js rules\n<!-- END:nextjs-agent-rules -->\n';
    const root = await project({ 'AGENTS.md': theirs });
    const ctx = makeContext({ cwd: root });
    await runAdd(opts, ctx, addons);
    const text = await readFile(path.join(root, 'AGENTS.md'), 'utf8');
    expect(text.startsWith('<!-- BEGIN:stackjoist-policy -->\n# ')).toBe(true);
    expect(text.endsWith(`<!-- END:stackjoist-policy -->\n\n${theirs}`)).toBe(true);
    const result = ctx.output.results[0] as { ok: boolean; checks: Array<{ status: string }> };
    expect(result.checks.filter((c) => c.status === 'FAIL')).toEqual([]);

    // Another tool changes its own block: StackJoist is still up to date.
    await writeFile(path.join(root, 'AGENTS.md'), `${text}\n## Team notes\n`);
    const again = makeContext({ cwd: root });
    await runAdd(opts, again, addons);
    expect(again.output.results[0]).toMatchObject({ upToDate: true });
  });

  it('writes a sidecar instead of overwriting an edited policy block', async () => {
    const root = await project();
    await runAdd(opts, makeContext({ cwd: root }), addons);
    const file = path.join(root, 'AGENTS.md');
    const edited = (await readFile(file, 'utf8')).replace('# ', '# Edited: ');
    await writeFile(file, edited);
    const state = JSON.parse(await readFile(path.join(root, '.stackjoist/state.json'), 'utf8')) as {
      files: Record<string, { sha256: string; block?: string }>;
    };
    expect(state.files['AGENTS.md']?.block).toBe('policy');
    // Pretend an older add-on version wrote a different block, so an update is due.
    state.files['AGENTS.md'] = { block: 'policy', sha256: 'f'.repeat(64) };
    await writeFile(path.join(root, '.stackjoist/state.json'), JSON.stringify(state));
    await runAdd(opts, makeContext({ cwd: root }), addons);
    expect(await readFile(file, 'utf8')).toBe(edited);
    expect(await readdir(root)).toContain('AGENTS.md.stackjoist-new');

    // While the user merges, re-runs report up to date and make no new backups.
    const backups = path.join(root, '.stackjoist/backups');
    const listBackups = () => readdir(backups).catch(() => []);
    const before = await listBackups();
    const rerun = makeContext({ cwd: root });
    await runAdd(opts, rerun, addons);
    expect(rerun.output.results[0]).toMatchObject({ upToDate: true });
    expect(await listBackups()).toEqual(before);
  });

  it('refuses an AGENTS.md with broken StackJoist markers', async () => {
    const broken = '<!-- BEGIN:stackjoist-policy -->\nhalf a block\n';
    const root = await project({ 'AGENTS.md': broken });
    await expect(runAdd(opts, makeContext({ cwd: root }), addons)).rejects.toThrow(
      PreconditionError,
    );
    expect(await readFile(path.join(root, 'AGENTS.md'), 'utf8')).toBe(broken);
  });

  it('requires --yes when it cannot ask', async () => {
    const root = await project();
    await expect(
      runAdd({ ...opts, yes: false }, makeContext({ cwd: root }), addons),
    ).rejects.toThrow(/without confirmation/);
    expect(await readdir(root)).toEqual(['package.json']);
  });

  it('does nothing when the user declines', async () => {
    const root = await project();
    const ctx = makeContext({ cwd: root, prompter: scriptedPrompter([['claude-code'], false]) });
    await runAdd({ ...opts, yes: false }, ctx, addons);
    expect(await readdir(root)).toEqual(['package.json']);
  });

  it('refuses to merge into an invalid .claude/settings.json', async () => {
    const root = await project({ '.claude/settings.json': '{ broken' });
    await expect(runAdd(opts, makeContext({ cwd: root }), addons)).rejects.toThrow(/Cannot merge/);
    expect(await readFile(path.join(root, '.claude/settings.json'), 'utf8')).toBe('{ broken');
  });

  it('adds CI for a pnpm project using the local pnpm version', async () => {
    const root = await project({ 'pnpm-lock.yaml': '' });
    const runner = fakeRunner(() => okResult('12.15.0'));
    await runAdd({ ...opts, id: 'ci-github' }, makeContext({ cwd: root, runner }), addons);
    const yml = await readFile(path.join(root, '.github/workflows/ci.yml'), 'utf8');
    expect(yml).toContain('version: 12');
    expect(yml).toContain('pnpm install --frozen-lockfile');
    expect(yml).toContain('pnpm run test');
  });

  it('explains why CI cannot be added without a lockfile', async () => {
    await expect(
      runAdd({ ...opts, id: 'ci-github' }, makeContext({ cwd: await project() }), addons),
    ).rejects.toThrow(/no lockfile/);
  });
});

describe('runAdd targets (T8.2)', () => {
  // A minimal add-on with two targets, one file per target.
  const twoTargets: Addon = {
    id: 'multi',
    title: 'Multi',
    description: 'test add-on',
    version: '1.0.0',
    targets: {
      option: 'agents',
      choices: [
        { id: 'one', label: 'One' },
        { id: 'two', label: 'Two' },
      ],
      default: ['one'],
    },
    incompatibility: () => undefined,
    changes: (ctx) =>
      Promise.resolve(
        ctx.targets.map((t) => ({ kind: 'managed' as const, path: `${t}.txt`, content: t })),
      ),
    verify: (_root, targets) =>
      Promise.resolve([{ name: `targets ${targets.join('+')}`, status: 'PASS' as const }]),
    limitations: [],
    nextSteps: [],
  };
  const multiOpts = { id: 'multi', dryRun: false, yes: true };
  const files = async (root: string) => (await readdir(root)).filter((f) => f.endsWith('.txt'));
  const recorded = async (root: string) =>
    (
      JSON.parse(await readFile(path.join(root, '.stackjoist/state.json'), 'utf8')) as {
        addons: Record<string, { targets?: string[] }>;
      }
    ).addons.multi?.targets;

  it('uses the default with --yes and records it', async () => {
    const root = await project();
    await runAdd(multiOpts, makeContext({ cwd: root }), [twoTargets]);
    expect(await files(root)).toEqual(['one.txt']);
    expect(await recorded(root)).toEqual(['one']);
  });

  it('installs the targets asked for, in the add-on order, and re-runs with them', async () => {
    const root = await project();
    await runAdd({ ...multiOpts, targets: ['two', 'one'] }, makeContext({ cwd: root }), [
      twoTargets,
    ]);
    expect(await files(root)).toEqual(['one.txt', 'two.txt']);
    expect(await recorded(root)).toEqual(['one', 'two']);
    const again = makeContext({ cwd: root });
    await runAdd(multiOpts, again, [twoTargets]);
    expect(again.output.results[0]).toMatchObject({ upToDate: true, targets: ['one', 'two'] });
  });

  it('asks interactively, starting from the default', async () => {
    const root = await project();
    const ctx = makeContext({ cwd: root, prompter: scriptedPrompter([['two'], true]) });
    await runAdd({ ...multiOpts, yes: false }, ctx, [twoTargets]);
    expect(await files(root)).toEqual(['two.txt']);
  });

  it('adding a target later is new work, not "up to date"', async () => {
    const root = await project();
    await runAdd(multiOpts, makeContext({ cwd: root }), [twoTargets]);
    await runAdd({ ...multiOpts, targets: ['one', 'two'] }, makeContext({ cwd: root }), [
      twoTargets,
    ]);
    expect(await files(root)).toEqual(['one.txt', 'two.txt']);
    expect(await recorded(root)).toEqual(['one', 'two']);
  });

  it('rejects unknown or empty targets, and targets for add-ons without any', async () => {
    const root = await project({ 'pnpm-lock.yaml': '' });
    const error = await runAdd(
      { ...multiOpts, targets: ['one', 'three'] },
      makeContext({ cwd: root }),
      [twoTargets],
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(UsageError);
    expect((error as UsageError).message).toBe('Unknown agents: three.');
    expect((error as UsageError).hint).toContain('one, two');
    await expect(
      runAdd({ ...multiOpts, targets: [] }, makeContext({ cwd: root }), [twoTargets]),
    ).rejects.toThrow(/--agents needs at least one value/);
    await expect(
      runAdd({ ...opts, id: 'ci-github', targets: ['one'] }, makeContext({ cwd: root }), addons),
    ).rejects.toThrow(/has no targets/);
    expect(await files(root)).toEqual([]);
  });

  it('ai-workflows records claude-code and accepts --agents claude-code', async () => {
    const root = await project();
    await runAdd({ ...opts, targets: ['claude-code'] }, makeContext({ cwd: root }), addons);
    const state = JSON.parse(await readFile(path.join(root, '.stackjoist/state.json'), 'utf8')) as {
      addons: Record<string, { targets?: string[] }>;
    };
    expect(state.addons['ai-workflows']?.targets).toEqual(['claude-code']);
  });
});
