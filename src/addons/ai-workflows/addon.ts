import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ASSETS_ROOT, listFiles } from '../../core/assets.js';
import { readFileInside } from '../../core/fs-safe.js';
import { findBlock } from '../blocks.js';
import type { Addon, AddonCheck, FileChange } from '../types.js';
import {
  ANTIGRAVITY_AGENTS_DIR,
  antigravityAgent,
  validateAntigravityAgent,
} from './antigravity.js';
import {
  CODEX_AGENTS_DIR,
  CODEX_HOOKS_DIR,
  CODEX_HOOKS_FILE,
  codexAgentToml,
  mergeCodexHooks,
  validateCodexAgent,
  validateCodexHooks,
} from './codex.js';
import { REFERENCE_PATH, splitPolicy, validateReference } from './policy.js';
import { SHARED_SKILLS_DIR, sharedSkill } from './shared.js';
import { mergeClaudeMd, mergeSettings } from './settings.js';
import { validateAgent, validatePolicy, validateSkill } from './validate.js';

const AI_ROOT = path.join(ASSETS_ROOT, 'ai');
/** Marker id of the policy block in AGENTS.md. */
export const POLICY_BLOCK = 'policy';
/** Coding agents the workflow can be installed for (T8.2, ADR-023). */
export const AGENT_TARGETS = [
  { id: 'claude-code', label: 'Claude Code' },
  { id: 'codex', label: 'OpenAI Codex' },
  { id: 'antigravity', label: 'Google Antigravity' },
] as const;
const READ_ONLY_AGENTS = new Set(['planner', 'code-reviewer', 'security-reviewer', 'ui-reviewer']);

interface WorkflowManifest {
  version: string;
}

async function readAsset(relative: string): Promise<string> {
  return readFile(path.join(AI_ROOT, relative), 'utf8');
}

export async function workflowVersion(): Promise<string> {
  return (JSON.parse(await readAsset('workflow.json')) as WorkflowManifest).version;
}

/** Maps the neutral asset layout to Claude Code's project layout. */
async function claudeCodeFiles(): Promise<Array<{ asset: string; target: string }>> {
  const files = await listFiles(AI_ROOT);
  const mapped: Array<{ asset: string; target: string }> = [];
  for (const file of files) {
    if (file.startsWith('skills/') || file.startsWith('agents/') || file.startsWith('hooks/')) {
      mapped.push({ asset: file, target: `.claude/${file}` });
    }
  }
  return mapped;
}

export async function verifyInstalled(
  root: string,
  targets: readonly string[] = ['claude-code'],
): Promise<AddonCheck[]> {
  const checks: AddonCheck[] = [];
  const agentsMd = await readFileInside(root, 'AGENTS.md');
  const block = agentsMd === undefined ? undefined : findBlock(agentsMd, POLICY_BLOCK);
  const reference = await readFileInside(root, REFERENCE_PATH);
  const policyProblems =
    block === undefined
      ? ['AGENTS.md is missing']
      : block.kind === 'found'
        ? // The required text may sit in either part of the split policy (ADR-022).
          validatePolicy(`${block.body}\n${reference ?? ''}`)
        : block.kind === 'malformed'
          ? [`StackJoist block markers: ${block.reason}`]
          : ['AGENTS.md has no StackJoist policy block'];
  policyProblems.push(
    ...(reference === undefined ? [`${REFERENCE_PATH} is missing`] : validateReference(reference)),
  );
  checks.push({
    name: `policy (AGENTS.md + ${REFERENCE_PATH})`,
    status: policyProblems.length === 0 ? 'PASS' : 'FAIL',
    ...(policyProblems.length ? { detail: policyProblems.join('; ') } : {}),
  });

  if (targets.includes('claude-code')) checks.push(...(await verifyClaudeCode(root)));
  if (targets.includes('codex') || targets.includes('antigravity')) {
    checks.push(await verifySharedSkills(root));
  }
  if (targets.includes('codex')) checks.push(...(await verifyCodex(root)));
  if (targets.includes('antigravity')) checks.push(await verifyAntigravity(root));
  checks.push({
    name: 'skills trigger and behave well in the chosen agents',
    status: 'NOT RUN',
    detail: 'qualitative; see the manual checklist in the StackJoist docs',
  });
  return checks;
}

/** Skills in .agents/skills/; Codex's agents/openai.yaml only when Codex is chosen. */
async function sharedSkillChanges(forCodex: boolean): Promise<FileChange[]> {
  const changes: FileChange[] = [];
  for (const file of await listFiles(path.join(AI_ROOT, 'skills'))) {
    const target = `${SHARED_SKILLS_DIR}/${file}`;
    const content = await readAsset(`skills/${file}`);
    if (!file.endsWith('/SKILL.md')) {
      changes.push({ kind: 'managed', path: target, content });
      continue;
    }
    const { skill, openaiYaml } = sharedSkill(content);
    changes.push({ kind: 'managed', path: target, content: skill });
    if (openaiYaml && forCodex) {
      const dir = target.slice(0, -'SKILL.md'.length);
      changes.push({ kind: 'managed', path: `${dir}agents/openai.yaml`, content: openaiYaml });
    }
  }
  return changes;
}

async function codexChanges(): Promise<FileChange[]> {
  const changes: FileChange[] = [];
  for (const file of await listFiles(path.join(AI_ROOT, 'agents'))) {
    const name = file.replace(/\.md$/, '');
    changes.push({
      kind: 'managed',
      path: `${CODEX_AGENTS_DIR}/${name}.toml`,
      content: codexAgentToml(await readAsset(`agents/${file}`)),
    });
  }
  for (const file of await listFiles(path.join(AI_ROOT, 'hooks'))) {
    changes.push({
      kind: 'managed',
      path: `${CODEX_HOOKS_DIR}/${file}`,
      content: await readAsset(`hooks/${file}`),
    });
  }
  changes.push({
    kind: 'merge',
    path: CODEX_HOOKS_FILE,
    description: 'add StackJoist hooks for Codex',
    edit: mergeCodexHooks,
  });
  return changes;
}

async function antigravityChanges(): Promise<FileChange[]> {
  const changes: FileChange[] = [];
  for (const file of await listFiles(path.join(AI_ROOT, 'agents'))) {
    changes.push({
      kind: 'managed',
      path: `${ANTIGRAVITY_AGENTS_DIR}/${file}`,
      content: antigravityAgent(await readAsset(`agents/${file}`)),
    });
  }
  return changes;
}

async function verifyAntigravity(root: string): Promise<AddonCheck> {
  const problems: string[] = [];
  for (const file of await listFiles(path.join(AI_ROOT, 'agents'))) {
    const target = `${ANTIGRAVITY_AGENTS_DIR}/${file}`;
    const text = await readFileInside(root, target);
    const readOnly = READ_ONLY_AGENTS.has(file.replace(/\.md$/, ''));
    if (text === undefined) problems.push(`${target} is missing`);
    else
      problems.push(...validateAntigravityAgent(text, { readOnly }).map((p) => `${target}: ${p}`));
  }
  return {
    name: `Antigravity agents (${ANTIGRAVITY_AGENTS_DIR})`,
    status: problems.length === 0 ? 'PASS' : 'FAIL',
    ...(problems.length ? { detail: problems.join('; ') } : {}),
  };
}

async function verifySharedSkills(root: string): Promise<AddonCheck> {
  const files = await listFiles(path.join(AI_ROOT, 'skills'));
  const problems: string[] = [];
  for (const file of files.filter((f) => f.endsWith('/SKILL.md'))) {
    const name = file.split('/')[0] ?? '';
    const target = `${SHARED_SKILLS_DIR}/${file}`;
    const text = await readFileInside(root, target);
    if (text === undefined) continue; // reported as sidecar/conflict by the engine
    const siblings = files
      .filter((f) => f.startsWith(`${name}/`))
      .map((f) => f.slice(name.length + 1));
    problems.push(...validateSkill(name, text, siblings).map((p) => `${target}: ${p}`));
  }
  return {
    name: `skills (${SHARED_SKILLS_DIR})`,
    status: problems.length === 0 ? 'PASS' : 'FAIL',
    ...(problems.length ? { detail: problems.join('; ') } : {}),
  };
}

async function verifyCodex(root: string): Promise<AddonCheck[]> {
  const problems: string[] = [];
  for (const file of await listFiles(path.join(AI_ROOT, 'agents'))) {
    const target = `${CODEX_AGENTS_DIR}/${file.replace(/\.md$/, '.toml')}`;
    const text = await readFileInside(root, target);
    if (text === undefined) problems.push(`${target} is missing`);
    else problems.push(...validateCodexAgent(text).map((p) => `${target}: ${p}`));
  }
  const hookProblems = validateCodexHooks(await readFileInside(root, CODEX_HOOKS_FILE));
  return [
    {
      name: `Codex agents (${CODEX_AGENTS_DIR})`,
      status: problems.length === 0 ? 'PASS' : 'FAIL',
      ...(problems.length ? { detail: problems.join('; ') } : {}),
    },
    {
      name: `Codex hooks (${CODEX_HOOKS_FILE})`,
      status: hookProblems.length === 0 ? 'PASS' : 'FAIL',
      ...(hookProblems.length ? { detail: hookProblems.join('; ') } : {}),
    },
  ];
}

async function verifyClaudeCode(root: string): Promise<AddonCheck[]> {
  const checks: AddonCheck[] = [];
  const claudeMd = await readFileInside(root, 'CLAUDE.md');
  const imports = claudeMd?.split(/\r?\n/).some((l) => l.trim() === '@AGENTS.md') ?? false;
  checks.push({ name: 'CLAUDE.md imports AGENTS.md', status: imports ? 'PASS' : 'FAIL' });

  const assets = await claudeCodeFiles();
  const problems: string[] = [];
  for (const { target } of assets) {
    const text = await readFileInside(root, target);
    if (text === undefined) continue; // reported as sidecar/conflict by the engine
    const skill = /^\.claude\/skills\/([^/]+)\/SKILL\.md$/.exec(target);
    if (skill?.[1]) {
      const dir = `.claude/skills/${skill[1]}/`;
      const siblings = assets
        .filter((a) => a.target.startsWith(dir))
        .map((a) => a.target.slice(dir.length));
      problems.push(...validateSkill(skill[1], text, siblings).map((p) => `${target}: ${p}`));
    }
    const agent = /^\.claude\/agents\/([^/]+)\.md$/.exec(target);
    if (agent?.[1]) {
      const readOnly = READ_ONLY_AGENTS.has(agent[1]);
      problems.push(...validateAgent(text, { readOnly }).map((p) => `${target}: ${p}`));
    }
  }
  checks.push({
    name: 'skills and agents',
    status: problems.length === 0 ? 'PASS' : 'FAIL',
    ...(problems.length ? { detail: problems.join('; ') } : {}),
  });

  const settings = await readFileInside(root, '.claude/settings.json');
  let settingsOk: boolean;
  try {
    const parsed = JSON.parse(settings ?? '{}') as { hooks?: Record<string, unknown> };
    settingsOk = ['PreToolUse', 'SessionStart'].every((e) => Array.isArray(parsed.hooks?.[e]));
  } catch {
    settingsOk = false;
  }
  checks.push({ name: '.claude/settings.json hooks', status: settingsOk ? 'PASS' : 'FAIL' });
  return checks;
}

async function claudeCodeChanges(): Promise<FileChange[]> {
  const changes: FileChange[] = [];
  for (const { asset, target } of await claudeCodeFiles()) {
    changes.push({ kind: 'managed', path: target, content: await readAsset(asset) });
  }
  changes.push(
    {
      kind: 'merge',
      path: 'CLAUDE.md',
      description: 'add "@AGENTS.md" import line',
      edit: mergeClaudeMd,
    },
    {
      kind: 'merge',
      path: '.claude/settings.json',
      description: 'add StackJoist hooks and "ask" permission rules',
      edit: mergeSettings,
    },
  );
  return changes;
}

export const aiWorkflows: Addon = {
  id: 'ai-workflows',
  title: 'AI workflow for coding agents',
  description:
    'AGENTS.md policy, 12 skills, 6 subagents and safety hooks for Claude Code, OpenAI Codex and Google Antigravity',
  version: '0.2.0',
  targets: {
    option: 'agents',
    choices: AGENT_TARGETS,
    default: ['claude-code'],
  },
  incompatibility: () => undefined,
  async changes(ctx) {
    // The policy lives in its own block, so AGENTS.md can also hold other tools' text (ADR-021),
    // and part of it moves to a reference file so agents load all of it (ADR-022).
    const policy = splitPolicy(await readAsset('AGENTS.md'));
    const changes: FileChange[] = [
      { kind: 'block', path: 'AGENTS.md', id: POLICY_BLOCK, content: policy.core },
      { kind: 'managed', path: REFERENCE_PATH, content: policy.reference },
    ];
    if (ctx.targets.includes('claude-code')) changes.push(...(await claudeCodeChanges()));
    if (ctx.targets.includes('codex') || ctx.targets.includes('antigravity')) {
      changes.push(...(await sharedSkillChanges(ctx.targets.includes('codex'))));
    }
    if (ctx.targets.includes('codex')) changes.push(...(await codexChanges()));
    if (ctx.targets.includes('antigravity')) changes.push(...(await antigravityChanges()));
    return changes;
  },
  verify: verifyInstalled,
  limitations: [
    'Hooks are best-effort safety nets; permission rules, CI and review remain the real controls.',
    "Removal is not automated: delete the files listed in .stackjoist/state.json and the StackJoist hooks in the agents' hook settings.",
  ],
  nextSteps: [
    `Commit AGENTS.md, ${REFERENCE_PATH} and .stackjoist/state.json with the agent files.`,
  ],
  targetNotes: {
    'claude-code': {
      limitations: [
        'Claude Code: read-only reviewers cannot use Edit/Write, but Bash could still change files; review their commands.',
      ],
      nextSteps: [
        'Claude Code: restart it in this project, review .claude/settings.json, and commit CLAUDE.md and .claude/.',
        'Claude Code: try /orchestrate <task> or /release-prep; other skills load automatically when relevant.',
      ],
    },
    codex: {
      limitations: [
        'Codex: custom agents have no tool list, so the read-only reviewers are read-only by instruction only.',
        'Codex: hooks cannot ask for approval, so risky commands and edits are blocked with the reason instead; Codex calls hooks a guardrail, not a complete enforcement boundary.',
        'Codex: the .env guard reads shell commands on a best-effort basis; a script that writes .env itself is not seen.',
      ],
      nextSteps: [
        'Codex: trust this project, then approve the StackJoist hooks (CLI: /hooks; VS Code extension: Review hooks, or Settings > Hooks). Codex skips project hooks until then; on Windows approve them in each one you use.',
        'Codex: commit .agents/skills/ and .codex/; skills load automatically, or call one with $<skill-name>.',
      ],
    },
    antigravity: {
      limitations: [
        'Antigravity: no StackJoist hooks yet (its project hooks fail open and the tool input is undocumented); the policy and your Antigravity permission settings are the controls.',
        'Antigravity: subagents only get the documented tools (read_file, edit_file, write_file, run_command); Grep and Glob map to read_file, WebFetch is dropped, and read-only reviewers that run commands are read-only by instruction only.',
      ],
      nextSteps: [
        'Antigravity: open this project, check that the skills and the 6 agents in .agents/agents/ are listed, and commit .agents/.',
        'Antigravity: call a skill with /<skill-name>; the main agent starts subagents with invoke_subagent.',
      ],
    },
  },
};
