// Pre-release gate: checks that a version is ready to publish before anything leaves the machine.
// Usage: node scripts/release-check.mjs <version> [--root <dir>] [--offline] [--notes-out <file>]
// Prints one `PASS|FAIL  <what>` line per check. Exit 0 = all pass, 1 = a check failed, 2 = bad usage.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execa } from 'execa';

const USAGE =
  'Usage: node scripts/release-check.mjs <version> [--root <dir>] [--offline] [--notes-out <file>]';

// Plain semver x.y.z with an optional prerelease part (e.g. 1.2.3-beta.1). No build metadata.
const SEMVER =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?$/;

function usageError(message) {
  console.error(`${message}\n${USAGE}`);
  process.exit(2);
}

function parseArgs(argv) {
  const options = { version: undefined, root: undefined, offline: false, notesOut: undefined };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--offline') {
      options.offline = true;
    } else if (arg === '--root' || arg === '--notes-out') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) usageError(`Missing value for ${arg}.`);
      if (arg === '--root') options.root = value;
      else options.notesOut = value;
    } else if (arg.startsWith('--')) {
      usageError(`Unknown option: ${arg}`);
    } else if (options.version === undefined) {
      options.version = arg;
    } else {
      usageError(`Unexpected argument: ${arg}`);
    }
  }
  if (options.version === undefined) usageError('Missing <version>.');
  return options;
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Returns the body of `## [version] - YYYY-MM-DD` up to the next `## ` heading, or undefined. */
function changelogSection(changelog, version) {
  const lines = changelog.split(/\r?\n/);
  const heading = new RegExp(`^## \\[${escapeRegExp(version)}\\] - (\\d{4}-\\d{2}-\\d{2})\\s*$`);
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return undefined;
  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## '));
  const date = heading.exec(lines[start])?.[1] ?? '';
  // Drop Keep a Changelog footer link definitions (`[0.1.0]: https://...`) after the last section.
  const body = (end === -1 ? rest : rest.slice(0, end))
    .filter((line) => !/^\[[^\]]+\]:\s*\S+/.test(line))
    .join('\n')
    .trim();
  return { date, body };
}

function isRealDate(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

const options = parseArgs(process.argv.slice(2));
const root = path.resolve(options.root ?? fileURLToPath(new URL('..', import.meta.url)));
const { version } = options;
const failures = [];

function check(condition, message) {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${message}`);
  if (!condition) failures.push(message);
}

// 1. Version format.
const semver = SEMVER.exec(version);
check(semver !== null, `${version} is a valid semver version (x.y.z[-prerelease])`);
check(
  semver === null || !(semver[1] === '0' && semver[2] === '0' && semver[3] === '0'),
  `${version} is not 0.0.0`,
);

// 2. package.json version.
let pkg;
try {
  pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
} catch (error) {
  check(false, `package.json is readable (${error instanceof Error ? error.message : error})`);
}
if (pkg !== undefined) {
  check(pkg.version === version, `package.json version (${String(pkg.version)}) equals ${version}`);
}
const packageName = typeof pkg?.name === 'string' ? pkg.name : 'create-stackjoist';

// 3. CHANGELOG.md section.
let section;
try {
  const changelog = await readFile(path.join(root, 'CHANGELOG.md'), 'utf8');
  section = changelogSection(changelog, version);
  check(section !== undefined, `CHANGELOG.md has a "## [${version}] - YYYY-MM-DD" section`);
} catch (error) {
  check(false, `CHANGELOG.md is readable (${error instanceof Error ? error.message : error})`);
}
if (section !== undefined) {
  check(isRealDate(section.date), `CHANGELOG.md section date ${section.date} is a real date`);
  check(section.body.length > 0, `CHANGELOG.md section for ${version} is not empty`);
}

// 4. Remote state: the tag and the npm version must not exist yet.
if (options.offline) {
  console.log('SKIP  remote tag and npm registry checks (--offline)');
} else {
  const tag = `v${version}`;
  const lsRemote = await execa('git', ['ls-remote', '--tags', 'origin', `refs/tags/${tag}`], {
    cwd: root,
    reject: false,
  });
  if (lsRemote.exitCode === 0) {
    check(lsRemote.stdout.trim() === '', `tag ${tag} does not exist on origin`);
  } else {
    check(false, `tag ${tag} does not exist on origin (git ls-remote failed: ${lsRemote.stderr})`);
  }

  const spec = `${packageName}@${version}`;
  const npmView = await execa('npm', ['view', spec, 'version'], { cwd: root, reject: false });
  if (npmView.exitCode === 0) {
    check(npmView.stdout.trim() === '', `${spec} is not published on npm`);
  } else if (/\bE404\b/.test(`${npmView.stderr}\n${npmView.stdout}`)) {
    // The package itself does not exist yet (first release): the version is free.
    check(true, `${spec} is not published on npm (registry returned E404)`);
  } else {
    const detail = npmView.stderr.trim().split(/\r?\n/)[0] ?? 'unknown error';
    check(false, `${spec} is not published on npm (npm view failed: ${detail})`);
  }
}

// 5. Release notes for `gh release create --notes-file`.
if (options.notesOut !== undefined) {
  if (section !== undefined && section.body.length > 0) {
    const target = path.resolve(options.notesOut);
    await writeFile(target, `${section.body}\n`);
    check(true, `release notes written to ${target}`);
  } else {
    check(false, `release notes written to ${options.notesOut} (no changelog section to write)`);
  }
}

if (failures.length > 0) {
  console.error(`\n${failures.length} release check(s) failed.`);
  process.exit(1);
}
console.log(`\nAll release checks passed for ${version}.`);
