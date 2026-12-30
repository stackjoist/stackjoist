import { spawnSync } from 'node:child_process';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execa } from 'execa';
import { describe, expect, it } from 'vitest';
import {
  antigravityAgent,
  antigravityTools,
  validateAntigravityAgent,
} from '../../src/addons/ai-workflows/antigravity.js';
import {
  CODEX_HOOKS,
  codexAgentToml,
  mergeCodexHooks,
  validateCodexAgent,
  validateCodexHooks,
} from '../../src/addons/ai-workflows/codex.js';
import { sharedSkill } from '../../src/addons/ai-workflows/shared.js';
import { parseFrontmatter } from '../../src/addons/ai-workflows/validate.js';
import { ASSETS_ROOT, listFiles } from '../../src/core/assets.js';
import { tempDir } from '../helpers.js';

const AI = path.join(ASSETS_ROOT, 'ai');

describe('Codex custom agents (ADR-023)', () => {
  it('converts every shipped agent into TOML with the fields Codex requires', async () => {
    for (const file of await listFiles(path.join(AI, 'agents'))) {
      const md = await readFile(path.join(AI, 'agents', file), 'utf8');
      const toml = codexAgentToml(md);
      expect(validateCodexAgent(toml), file).toEqual([]);
      const { fields, body } = parseFrontmatter(md);
      expect(toml).toContain(`name = ${JSON.stringify(fields['name'])}`);
      expect(toml).toContain(`description = ${JSON.stringify(fields['description'])}`);
      // The instructions are the agent body, unchanged, inside a TOML literal string.
      const instructions = /^developer_instructions = '''\n([\s\S]*)\n'''\n$/m.exec(toml)?.[1];
      expect(instructions).toBe(body.trim());
      // Claude-specific fields do not leak into Codex.
      expect(toml).not.toMatch(/^(tools|model) =/m);
    }
  });

  it('escapes quotes in the description and refuses text TOML cannot hold', () => {
    const toml = codexAgentToml('---\nname: a\ndescription: Says "hi" \\ there\n---\nBody\n');
    expect(toml).toContain('description = "Says \\"hi\\" \\\\ there"');
    expect(() => codexAgentToml("---\nname: a\ndescription: d\n---\nx ''' y\n")).toThrow(/'''/);
    expect(() => codexAgentToml('---\nname: a\n---\nBody\n')).toThrow(/name and description/);
  });

  it('reports generated agents that lack a required field', () => {
    expect(validateCodexAgent('name = "a"\n')).toEqual([
      'missing description',
      'missing developer_instructions',
    ]);
  });
});

describe('Codex hooks.json merge', () => {
  type HooksFile = {
    hooks: Record<string, Array<{ matcher?: string; hooks: Array<{ command: string }> }>>;
  };
  const parse = (text: string) => JSON.parse(text) as HooksFile & Record<string, unknown>;

  it('creates the StackJoist hooks and is idempotent', () => {
    const once = mergeCodexHooks(undefined);
    expect(parse(once).hooks).toEqual(CODEX_HOOKS);
    expect(mergeCodexHooks(once)).toBe(once);
    expect(validateCodexHooks(once)).toEqual([]);
  });

  it('keeps the user hooks and other keys, and replaces an older StackJoist entry', () => {
    const theirs = JSON.stringify({
      note: 'mine',
      hooks: {
        PreToolUse: [
          { matcher: 'Bash', hooks: [{ type: 'command', command: 'node my-guard.mjs' }] },
          {
            matcher: 'Bash',
            hooks: [{ type: 'command', command: 'node ./.codex/hooks/stackjoist-old.mjs' }],
          },
        ],
        Stop: [{ hooks: [{ type: 'command', command: 'echo done' }] }],
      },
    });
    const merged = parse(mergeCodexHooks(theirs));
    expect(merged['note']).toBe('mine');
    expect(merged.hooks['Stop']).toHaveLength(1);
    const commands = (merged.hooks['PreToolUse'] ?? []).flatMap((g) =>
      g.hooks.map((h) => h.command),
    );
    expect(commands[0]).toBe('node my-guard.mjs');
    expect(commands.filter((c) => c.includes('stackjoist-'))).toHaveLength(2);
    expect(commands.some((c) => c.includes('stackjoist-old'))).toBe(false);
  });

  it('refuses files it cannot merge safely', () => {
    expect(() => mergeCodexHooks('{ broken')).toThrow(/not valid JSON/);
    expect(() => mergeCodexHooks('[]')).toThrow(/JSON object/);
    expect(() => mergeCodexHooks('{"hooks":{"PreToolUse":{}}}')).toThrow(/not an array/);
  });

  it('runs the guards from the project root in Codex mode', () => {
    const commands = Object.values(CODEX_HOOKS).flatMap((groups) =>
      groups.flatMap((g) => g.hooks.map((h) => h.command)),
    );
    for (const command of commands) {
      expect(command).toMatch(
        /^node "\$\(git rev-parse --show-toplevel\)\/\.codex\/hooks\/stackjoist-[a-z-]+\.mjs" --agent codex$/,
      );
    }
  });

  // Codex starts `cmd.exe /C "<command>"` on Windows unless another shell is configured.
  const shells: Array<[string, (command: string) => [string, string[], boolean]]> = [
    ['cmd.exe', (command) => ['cmd.exe', ['/C', `"${command}"`], true]],
    ['PowerShell', (command) => ['powershell.exe', ['-NoProfile', '-Command', command], false]],
  ];
  it.runIf(process.platform === 'win32').each(shells)(
    'runs the Windows hook commands in %s, also from a subfolder of a path with spaces',
    async (_name, shell) => {
      const root = path.join(await tempDir(), 'my app & co');
      await mkdir(path.join(root, 'docs'), { recursive: true });
      await writeFile(path.join(root, 'docs', 'PROGRESS.md'), '## Next\n\nAdd /version.\n');
      await cp(path.join(AI, 'hooks'), path.join(root, '.codex', 'hooks'), { recursive: true });
      await execa('git', ['init', '-q'], { cwd: root });
      const start = (event: string, group: number, cwd: string, input: unknown): string => {
        const command = CODEX_HOOKS[event]?.[group]?.hooks[0]?.commandWindows ?? '';
        const [program, args, windowsVerbatimArguments] = shell(command);
        const r = spawnSync(program, args, {
          cwd,
          input: JSON.stringify(input),
          encoding: 'utf8',
          windowsVerbatimArguments,
        });
        expect(r.status, r.stderr).toBe(0);
        return r.stdout;
      };
      for (const cwd of [root, path.join(root, 'docs')]) {
        const push = start('PreToolUse', 0, cwd, { tool_input: { command: 'git push' } });
        // Codex mode denies; the Claude Code mode would ask.
        expect(push).toContain('"permissionDecision":"deny"');
        expect(
          start('PreToolUse', 1, cwd, {
            tool_input: { command: '*** Begin Patch\n*** Add File: .env\n+A=1\n*** End Patch' },
          }),
        ).toContain('"permissionDecision":"deny"');
      }
      expect(start('SessionStart', 0, root, {})).toContain('Add /version.');
    },
    30_000,
  );

  it('reports a hooks.json without StackJoist hooks', () => {
    expect(validateCodexHooks(undefined)).toEqual(['.codex/hooks.json is missing']);
    expect(validateCodexHooks('{"hooks":{}}')).toEqual([
      '.codex/hooks.json has no StackJoist PreToolUse hook',
      '.codex/hooks.json has no StackJoist SessionStart hook',
    ]);
  });
});

describe('shared skills for Codex and Antigravity', () => {
  it('keeps only name and description, and the body', async () => {
    for (const file of (await listFiles(path.join(AI, 'skills'))).filter((f) =>
      f.endsWith('/SKILL.md'),
    )) {
      const md = await readFile(path.join(AI, 'skills', file), 'utf8');
      const { skill } = sharedSkill(md);
      const { fields, body } = parseFrontmatter(skill);
      expect(Object.keys(fields), file).toEqual(['name', 'description']);
      expect(fields).toEqual({
        name: parseFrontmatter(md).fields['name'],
        description: parseFrontmatter(md).fields['description'],
      });
      expect(body).not.toContain('$ARGUMENTS');
    }
  });

  it("turns Claude Code's disable-model-invocation into Codex's openai.yaml policy", () => {
    const explicit = sharedSkill(
      '---\nname: s\ndescription: d\ndisable-model-invocation: true\nargument-hint: <x>\n---\nTask: $ARGUMENTS\n',
    );
    expect(explicit.skill).toBe(
      '---\nname: s\ndescription: d\n---\nTask: the task the user gave with this skill\n',
    );
    expect(explicit.openaiYaml).toContain('allow_implicit_invocation: false');
    expect(sharedSkill('---\nname: s\ndescription: d\n---\nBody\n').openaiYaml).toBeUndefined();
  });
});

describe('Antigravity subagents (ADR-023)', () => {
  const READ_ONLY = ['planner', 'code-reviewer', 'security-reviewer', 'ui-reviewer'];

  it('converts every shipped agent with documented tool names only', async () => {
    for (const file of await listFiles(path.join(AI, 'agents'))) {
      const md = await readFile(path.join(AI, 'agents', file), 'utf8');
      const out = antigravityAgent(md);
      const name = file.replace(/\.md$/, '');
      expect(validateAntigravityAgent(out, { readOnly: READ_ONLY.includes(name) }), file).toEqual(
        [],
      );
      const { fields, body } = parseFrontmatter(out);
      expect(Object.keys(fields)).toEqual(['name', 'description', 'tools', 'model']);
      expect(fields['model']).toBe('inherit');
      expect(JSON.parse(`"${fields['description']}"`)).toBe(
        parseFrontmatter(md).fields['description'],
      );
      expect(body.trim()).toBe(parseFrontmatter(md).body.trim());
    }
  });

  it('maps Claude Code tools and refuses tools without a documented equivalent', () => {
    expect(antigravityTools('Read, Grep, Glob, WebFetch')).toEqual(['read_file']);
    expect(antigravityTools('Read, Grep, Glob, Bash')).toEqual(['read_file', 'run_command']);
    expect(antigravityTools('Read, Edit, Write, Grep, Glob, Bash')).toEqual([
      'read_file',
      'edit_file',
      'write_file',
      'run_command',
    ]);
    expect(() => antigravityTools('Read, NotebookEdit')).toThrow(/NotebookEdit/);
  });

  it('reports undocumented tools and edit tools on read-only agents', () => {
    const agent = (tools: string) => `---\nname: a\ndescription: d\ntools: ${tools}\n---\nBody\n`;
    expect(validateAntigravityAgent(agent('[read_file, grep]'), { readOnly: false })).toEqual([
      'undocumented tool "grep" (may make the subagent hang)',
    ]);
    expect(validateAntigravityAgent(agent('[read_file, edit_file]'), { readOnly: true })).toEqual([
      'read-only agent has edit tools',
    ]);
    expect(validateAntigravityAgent(agent('read_file'), { readOnly: false })).toEqual([
      'tools is not a [list]',
    ]);
  });
});
