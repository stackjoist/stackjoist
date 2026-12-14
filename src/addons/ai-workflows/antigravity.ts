// Google Antigravity adapter (ADR-023). Facts from antigravity.google/docs/subagents, read
// 2026-12-14: workspace subagents are .agents/agents/<name>.md with `name` and `description`
// required, `tools` (default []) and `model` (`inherit`, `flash` or `pro`); the body is the
// system prompt. The docs name only read_file, edit_file, write_file and run_command, and warn
// that an unmapped tool name may make the subagent hang, so only those names are written.
// Skills come from .agents/skills/ (shared.ts). Hooks are not installed (owner decision).
import { parseFrontmatter } from './validate.js';

export const ANTIGRAVITY_AGENTS_DIR = '.agents/agents';

/** The tool names the Antigravity docs document for subagents. */
export const ANTIGRAVITY_TOOLS = ['read_file', 'edit_file', 'write_file', 'run_command'] as const;
type AntigravityTool = (typeof ANTIGRAVITY_TOOLS)[number];

/**
 * Claude Code tool → Antigravity tool. Grep and Glob have no documented equivalent, so they
 * fall back to reading; WebFetch has none and is dropped (`null`).
 */
const TOOL_MAP: Record<string, AntigravityTool | null> = {
  Read: 'read_file',
  Grep: 'read_file',
  Glob: 'read_file',
  Edit: 'edit_file',
  Write: 'write_file',
  Bash: 'run_command',
  WebFetch: null,
};

export function antigravityTools(claudeTools: string): AntigravityTool[] {
  const tools = new Set<AntigravityTool>();
  for (const tool of claudeTools
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)) {
    if (!(tool in TOOL_MAP)) throw new Error(`no Antigravity tool for "${tool}"`);
    const mapped = TOOL_MAP[tool];
    if (mapped) tools.add(mapped);
  }
  // Keep the documented order so the output is stable.
  return ANTIGRAVITY_TOOLS.filter((t) => tools.has(t));
}

/** Converts a neutral agent definition into an Antigravity subagent. */
export function antigravityAgent(markdown: string): string {
  const { fields, body } = parseFrontmatter(markdown);
  const name = fields['name'];
  const description = fields['description'];
  if (!name || !description) throw new Error('agent definition needs name and description');
  const tools = antigravityTools(fields['tools'] ?? '');
  return [
    '---',
    `name: ${name}`,
    // A YAML double-quoted string; JSON's escapes are valid YAML.
    `description: ${JSON.stringify(description)}`,
    `tools: [${tools.join(', ')}]`,
    'model: inherit',
    '---',
    body.replace(/^\n+/, ''),
  ].join('\n');
}

/** Problems with an installed Antigravity subagent. */
export function validateAntigravityAgent(text: string, options: { readOnly: boolean }): string[] {
  let fields: Record<string, string>;
  try {
    ({ fields } = parseFrontmatter(text));
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }
  const problems = ['name', 'description', 'tools']
    .filter((key) => !fields[key])
    .map((key) => `missing ${key}`);
  const list = /^\[(.*)\]$/.exec(fields['tools'] ?? '')?.[1];
  if (fields['tools'] && list === undefined) problems.push('tools is not a [list]');
  const tools = (list ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  for (const tool of tools) {
    if (!(ANTIGRAVITY_TOOLS as readonly string[]).includes(tool)) {
      problems.push(`undocumented tool "${tool}" (may make the subagent hang)`);
    }
  }
  if (options.readOnly && tools.some((t) => t === 'edit_file' || t === 'write_file')) {
    problems.push('read-only agent has edit tools');
  }
  return problems;
}
