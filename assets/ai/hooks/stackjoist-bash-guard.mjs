#!/usr/bin/env node
// Installed by StackJoist (managed file). Claude Code PreToolUse hook for the Bash and
// PowerShell tools.
// With `--agent codex` it runs as an OpenAI Codex hook: Codex cannot "ask" from a PreToolUse
// hook (it would run the tool anyway), so every "ask" becomes "deny" with the same reason.
// Asks for human confirmation before destructive or externally visible commands, and blocks
// the usual shell ways of writing real environment files (.env, .env.local, ...), as the file
// guard does for edits. Reading them and writing templates such as .env.example stay allowed.
// Hooks are best-effort: the real controls are permission rules, CI and code review.
// If this script cannot parse its input it allows the call (fails open) rather than
// blocking all work; the `permissions.ask` rules installed alongside still apply.

const RULES = [
  [
    /\bgit\s+push\b[^\n]*\s(--force\b|--force-with-lease\b|-f\b)/,
    'force-push rewrites remote history',
  ],
  [/\bgit\s+push\b/, 'pushing is externally visible'],
  [/\bgit\s+reset\s+--hard\b/, 'git reset --hard discards local changes'],
  [/\bgit\s+clean\s+-[a-z]*f/, 'git clean -f deletes untracked files'],
  [/\bgit\s+(checkout|restore)\s+(--\s+)?\.(\s|$)/, 'discards all uncommitted changes'],
  [/\bgit\s+commit\b[^\n]*--amend\b/, 'amending rewrites a commit'],
  [/\bgit\s+branch\s+-D\b/, 'force-deletes a branch'],
  [
    /\b(npm|pnpm|yarn|bun)\s+(publish|unpublish|deprecate)\b/,
    'publishing to a registry is public and hard to undo',
  ],
  [
    /\bprisma\s+migrate\s+reset\b|--force-reset\b|--accept-data-loss\b/,
    'resets or drops database data',
  ],
  [/\b(drop\s+(database|table|schema)|truncate\s+table)\b/i, 'destroys database data'],
  [
    /\bdocker\s+(compose\s+down\b[^\n]*\s-v\b|volume\s+(rm|prune)\b|system\s+prune\b)/,
    'deletes Docker volumes or data',
  ],
  [
    /\b(kubectl\s+delete|terraform\s+(apply|destroy)|helm\s+(uninstall|delete))\b/,
    'changes live infrastructure',
  ],
  [/\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(ba|z)?sh\b/, 'runs a downloaded script'],
  [
    /\brm\s+-[a-z]*r[a-z]*\s+(-[a-z]+\s+)*(\/|~|\.\.|\$HOME|[a-z]:[\\/])/i,
    'recursive delete outside the project',
  ],
  // The same two risks in PowerShell.
  [
    /\b(iwr|irm|curl|wget|invoke-webrequest|invoke-restmethod)\b[^\n|]*\|\s*(iex|invoke-expression)\b|\b(iex|invoke-expression)\b[^\n]*\b(iwr|irm|invoke-webrequest|invoke-restmethod|downloadstring)\b/i,
    'runs a downloaded script',
  ],
  [
    /\b(remove-item|ri|rm|rd|rmdir|del|erase)\b(?=[^\n;|]*\s-r(ec\w*)?\b)[^\n;|]*\s["']?(\/|~|\.\.|\$HOME|\$env:USERPROFILE|[a-z]:[\\/])/i,
    'recursive delete outside the project',
  ],
];

const ENV_TEMPLATE = /^\.env\.(example|sample|template|defaults)$/i;
const ENV_FILE = /^\.env(\..+)?$/i;

// Redirects, separators, then words (quoted parts stay together).
const TOKENS = /(\d?&?>{1,2}\|?)|([;|&\n()]+|[{}](?=\s|$))|((?:"[^"]*"|'[^']*'|[^\s;|&<>()"'])+)/g;
const SHELLS = /^(ba|z|da)?sh$|^cmd$|^powershell$|^pwsh$/;
// Commands that change every file they name.
const WRITERS =
  /^(tee|touch|truncate|shred|rm|del|erase|unlink|mv|move|ren|dd|remove-item|ri|set-content|sc|add-content|ac|clear-content|clc|out-file|tee-object|new-item|ni|move-item|mi|rename-item|rni)$/;
// Commands that only change their destination.
const COPIERS = /^(cp|copy|copy-item|cpi|install)$/;
// File calls inside inline code: .NET, Node.js and Python.
const CODE_WRITES =
  /\bfile\]::(write|append|create|delete|move|replace|copy)|\b(write|append)File(Sync)?\(|\bopen\([^)\n]*,\s*['"][wax]/gi;
// `$path = '.env'` or `const file = ".env"`; a value that reads the file is not a path to it.
const ASSIGNMENT = /([A-Za-z_]\w*)\s*=(?![=>])\s*([^\n;]+)/g;
const READS = /\b(get-content|gc|cat|type|grep|select-string|sls|test-path)\b|read/i;

const unquote = (word) => word.replace(/["']/g, '');

/** The real environment file a word names ("./.env", "of=.env", "a,.env"), if any. */
function envFile(word) {
  return unquote(word)
    .split(/[\\/=:,]/)
    .find((part) => ENV_FILE.test(part) && !ENV_TEMPLATE.test(part));
}

/** The environment file a piece of code names, if any. */
const namedIn = (code) => (code.match(/[\w.-]*\.env[\w.-]*/gi) ?? []).map(envFile).find(Boolean);

/** Variables that hold the path of an environment file: name -> file. */
function pathVariables(command) {
  const files = new Map();
  for (const [, name, value] of command.matchAll(ASSIGNMENT)) {
    const source = value.match(/\$\{?([A-Za-z_]\w*)/)?.[1];
    const file = READS.test(value) ? undefined : (namedIn(value) ?? files.get(source));
    if (file) files.set(name, file);
    else files.delete(name);
  }
  return files;
}

/** The environment file one simple command writes, if any; `fileOf` resolves a word. */
function writtenByCommand(words, fileOf) {
  let start = 0;
  if (/^\$/.test(words[0] ?? '') && words[1] === '=') start = 2;
  while (/^(sudo|command|env|then|do|else|\w+=.*)$/.test(words[start] ?? '')) start += 1;
  const name = unquote(words[start] ?? '')
    .split(/[\\/]/)
    .pop()
    .replace(/\.exe$/i, '')
    .toLowerCase();
  const args = words.slice(start + 1);
  if (SHELLS.test(name)) return args.map((arg) => writtenEnvFile(unquote(arg))).find(Boolean);
  const inPlace = /^(sed|perl)$/.test(name) && args.some((arg) => /^-\w*i|^--in-place/.test(arg));
  if (WRITERS.test(name) || inPlace) return args.map(fileOf).find(Boolean);
  if (COPIERS.test(name)) {
    const named = args.findIndex((arg) => /^-dest/i.test(arg));
    const target = named >= 0 ? args[named + 1] : args.filter((arg) => !/^-/.test(arg)).pop();
    return fileOf(target ?? '');
  }
  return undefined;
}

/** The environment file a shell command line writes, if any (best effort, not a parser). */
function writtenEnvFile(command) {
  const variables = pathVariables(command);
  for (const line of command.split('\n')) {
    for (const call of line.matchAll(CODE_WRITES)) {
      const code = line.slice(call.index);
      // A variable counts as the target only in the first argument; later ones are content.
      const target = code.slice(code.indexOf('(') + 1).split(',')[0] ?? '';
      const names = target.match(/[A-Za-z_]\w*/g) ?? [];
      const found = namedIn(code) ?? names.map((name) => variables.get(name)).find(Boolean);
      if (found) return found;
    }
  }
  const fileOf = (word) =>
    envFile(word) ?? variables.get(/^\$\{?([A-Za-z_]\w*)/.exec(unquote(word))?.[1]);
  let words = [];
  let redirect = false;
  for (const [, arrow, separator, word] of command.matchAll(TOKENS)) {
    if (arrow) redirect = true;
    else if (separator) {
      const found = writtenByCommand(words, fileOf);
      if (found) return found;
      words = [];
      redirect = false;
    } else if (redirect) {
      const found = fileOf(word);
      if (found) return found;
      redirect = false;
    } else words.push(word);
  }
  return writtenByCommand(words, fileOf);
}

const CODEX = process.argv.slice(2).join(' ') === '--agent codex';

async function readStdin() {
  let data = '';
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

function decide(command) {
  for (const [pattern, reason] of RULES) {
    if (pattern.test(command)) return reason;
  }
  return undefined;
}

function respond(permissionDecision, permissionDecisionReason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision,
        permissionDecisionReason,
      },
    }),
  );
}

async function main() {
  let input;
  try {
    input = JSON.parse(await readStdin());
  } catch {
    return;
  }
  const command = input?.tool_input?.command;
  if (typeof command !== 'string') return;
  const env = writtenEnvFile(command);
  if (env) {
    respond(
      'deny',
      `StackJoist guard: ${env} holds real secrets and must be edited by a human. Update .env.example instead.`,
    );
    return;
  }
  const reason = decide(command);
  if (!reason) return;
  const ask = `StackJoist guard: ${reason}. AGENTS.md requires human approval for this.`;
  respond(
    CODEX ? 'deny' : 'ask',
    CODEX
      ? `${ask} Blocked because Codex hooks cannot ask: tell the user the exact command and let them run it.`
      : ask,
  );
}

await main().catch(() => undefined);
