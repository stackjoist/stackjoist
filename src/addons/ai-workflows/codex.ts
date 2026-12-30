// OpenAI Codex adapter (ADR-023). Facts from the official Codex docs, read 2026-12-14:
// skills in .agents/skills/ (shared with Antigravity), custom agents as TOML in
// .codex/agents/, hooks in .codex/hooks.json (trusted projects only, each hook approved
// in /hooks; exit 2 or a "deny" decision blocks; "ask" is not supported for PreToolUse).
import { parseFrontmatter } from './validate.js';

export const CODEX_AGENTS_DIR = '.codex/agents';
export const CODEX_HOOKS_DIR = '.codex/hooks';
export const CODEX_HOOKS_FILE = '.codex/hooks.json';
const HOOK_MARKER = '/.codex/hooks/stackjoist-';

/** TOML basic string: JSON's escapes (\", \\, \n, \uXXXX) are valid TOML. */
const tomlString = (value: string): string => JSON.stringify(value);

/**
 * Converts a neutral agent definition (Markdown with name/description/tools frontmatter)
 * into a Codex custom agent. Codex has no per-agent tool list and model names differ, so
 * `tools` and `model` are dropped; read-only agents stay read-only through their instructions.
 */
export function codexAgentToml(markdown: string): string {
  const { fields: data, body } = parseFrontmatter(markdown);
  const name = data['name'];
  const description = data['description'];
  if (!name || !description) throw new Error('agent definition needs name and description');
  const instructions = body.replace(/^\s+/, '').replace(/\s+$/, '');
  if (instructions.includes("'''")) {
    throw new Error(`agent ${name}: instructions must not contain ''' (TOML literal string)`);
  }
  return [
    '# Installed by StackJoist (managed file). OpenAI Codex custom agent.',
    `name = ${tomlString(name)}`,
    `description = ${tomlString(description)}`,
    `developer_instructions = '''\n${instructions}\n'''`,
    '',
  ].join('\n');
}

interface CodexHook {
  type: 'command';
  command: string;
  commandWindows: string;
  timeout: number;
  statusMessage: string;
}

// Codex runs hooks through cmd.exe on Windows, where `$(...)` is not expanded and the hook
// fails open. This form has no shell syntax, so cmd.exe and PowerShell both run it. argv is
// rebuilt so the script sees `--agent codex` as if it had been started directly.
const windowsCommand = (script: string): string =>
  'node -e "' +
  "const root=require('child_process').execSync('git rev-parse --show-toplevel').toString().trim();" +
  `const file=root+'/${CODEX_HOOKS_DIR}/${script}';` +
  "process.argv.splice(1,process.argv.length,file,'--agent','codex');" +
  "import(require('url').pathToFileURL(file))" +
  '"';

function hook(script: string, statusMessage: string): CodexHook {
  // The project root, as in the Codex docs' examples; hooks run in the session's directory.
  return {
    type: 'command',
    command: `node "$(git rev-parse --show-toplevel)${HOOK_MARKER}${script.slice('stackjoist-'.length)}" --agent codex`,
    commandWindows: windowsCommand(script),
    timeout: 10,
    statusMessage,
  };
}

export const CODEX_HOOKS: Record<string, Array<{ matcher: string; hooks: CodexHook[] }>> = {
  PreToolUse: [
    {
      matcher: '^Bash$',
      hooks: [hook('stackjoist-bash-guard.mjs', 'StackJoist: checking the command')],
    },
    {
      matcher: '^(apply_patch|Edit|Write)$',
      hooks: [hook('stackjoist-file-guard.mjs', 'StackJoist: checking the edit')],
    },
  ],
  SessionStart: [
    {
      matcher: '^(startup|resume|clear)$',
      hooks: [hook('stackjoist-session-start.mjs', 'StackJoist: loading the last handoff')],
    },
  ],
};

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function isOurs(handler: unknown): boolean {
  return (
    isObject(handler) &&
    typeof handler['command'] === 'string' &&
    handler['command'].replace(/\\/g, '/').includes(HOOK_MARKER)
  );
}

/** Merges StackJoist's hooks into .codex/hooks.json; other hooks and keys are kept. */
export function mergeCodexHooks(current: string | undefined): string {
  let file: Json = {};
  if (current !== undefined && current.trim() !== '') {
    let parsed: unknown;
    try {
      parsed = JSON.parse(current);
    } catch {
      throw new Error(`${CODEX_HOOKS_FILE} is not valid JSON; fix it or merge the hooks manually`);
    }
    if (!isObject(parsed)) throw new Error(`${CODEX_HOOKS_FILE} must contain a JSON object`);
    file = parsed;
  }
  const hooks = file['hooks'] ?? {};
  if (!isObject(hooks)) throw new Error(`"hooks" in ${CODEX_HOOKS_FILE} is not an object`);
  const merged: Json = { ...hooks };
  for (const [event, groups] of Object.entries(CODEX_HOOKS)) {
    const existing = hooks[event] ?? [];
    if (!Array.isArray(existing)) throw new Error(`"hooks.${event}" is not an array`);
    const kept = existing
      .map((group: unknown) =>
        isObject(group) && Array.isArray(group['hooks'])
          ? { ...group, hooks: group['hooks'].filter((h: unknown) => !isOurs(h)) }
          : group,
      )
      .filter(
        (group) => !isObject(group) || !Array.isArray(group['hooks']) || group['hooks'].length,
      );
    merged[event] = [...kept, ...groups];
  }
  return `${JSON.stringify({ ...file, hooks: merged }, null, 2)}\n`;
}

/** Problems with an installed .codex/hooks.json (missing StackJoist hooks). */
export function validateCodexHooks(text: string | undefined): string[] {
  if (text === undefined) return [`${CODEX_HOOKS_FILE} is missing`];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [`${CODEX_HOOKS_FILE} is not valid JSON`];
  }
  const hooks = isObject(parsed) ? parsed['hooks'] : undefined;
  return Object.keys(CODEX_HOOKS)
    .filter((event) => {
      const groups: unknown = isObject(hooks) ? hooks[event] : undefined;
      return !(
        Array.isArray(groups) &&
        groups.some((g) => isObject(g) && Array.isArray(g['hooks']) && g['hooks'].some(isOurs))
      );
    })
    .map((event) => `${CODEX_HOOKS_FILE} has no StackJoist ${event} hook`);
}

/** Problems with a generated agent TOML (the fields Codex requires). */
export function validateCodexAgent(text: string): string[] {
  return ['name', 'description', 'developer_instructions']
    .filter((key) => !new RegExp(`^${key} = `, 'm').test(text))
    .map((key) => `missing ${key}`);
}
