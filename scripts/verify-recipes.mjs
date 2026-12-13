// Full recipe verification: generate each recipe with each package manager using the
// built CLI, install for real, then run the generated project's own checks.
// Usage: node scripts/verify-recipes.mjs [--recipe <id>] [--pm npm|pnpm] [--keep]
import { access, appendFile, mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { execa } from 'execa';

const root = fileURLToPath(new URL('..', import.meta.url));
// Our own verification runs do not send Next.js telemetry. Generated projects keep
// Next.js defaults; their README explains how to opt out.
process.env.NEXT_TELEMETRY_DISABLED = '1';
const cli = path.join(root, 'dist', 'cli', 'index.js');
const { execaRunner } = await import(new URL('../dist/core/exec.js', import.meta.url).href);
const { recipes } = await import(new URL('../dist/recipes/registry.js', import.meta.url).href);
const { runVerify } = await import(new URL('../dist/verify/run.js', import.meta.url).href);

const { values } = parseArgs({
  options: {
    recipe: { type: 'string', multiple: true },
    pm: { type: 'string', multiple: true },
    keep: { type: 'boolean', default: false },
  },
});
const selected = recipes.filter((r) => !values.recipe || values.recipe.includes(r.id));
const packageManagers = values.pm ?? ['npm', 'pnpm'];
// A typo must never turn into an empty, "passing" run.
const unknownRecipes = (values.recipe ?? []).filter((id) => !recipes.some((r) => r.id === id));
const unknownPms = packageManagers.filter((pm) => pm !== 'npm' && pm !== 'pnpm');
if (unknownRecipes.length > 0 || unknownPms.length > 0) {
  console.error(
    `Unknown ${unknownRecipes.length > 0 ? `recipe: ${unknownRecipes.join(', ')}` : `package manager: ${unknownPms.join(', ')}`}. Recipes: ${recipes.map((r) => r.id).join(', ')}; package managers: npm, pnpm.`,
  );
  process.exit(2);
}
const report = [];

/** A port that is free right now, so E2E never collides with servers already running here. */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function dockerAvailable() {
  const r = await execa('docker', ['compose', 'version'], { reject: false });
  return !r.failed;
}
const hasDocker = await dockerAvailable();

for (const recipe of selected) {
  for (const pm of packageManagers) {
    const label = `${recipe.id} / ${pm}`;
    const work = await mkdtemp(path.join(os.tmpdir(), 'stackjoist-recipe-'));
    const project = path.join(work, 'app');
    console.log(`\n=== ${label}  (${project})`);
    const rows = [];
    try {
      const started = Date.now();
      const create = await execa(
        'node',
        [cli, 'app', '--template', recipe.id, '--pm', pm, '--yes', '--no-git', '--json'],
        { cwd: work, reject: false },
      );
      rows.push({
        name: 'create + install',
        status: create.exitCode === 0 ? 'PASS' : 'FAIL',
        durationMs: Date.now() - started,
        ...(create.exitCode === 0
          ? {}
          : { output: `${create.stdout}\n${create.stderr}`.slice(-4000) }),
      });
      if (create.exitCode === 0) {
        process.env.E2E_PORT = String(await freePort());
        rows.push(
          ...(await runVerify(recipe.verify, {
            cwd: project,
            packageManager: pm,
            runner: execaRunner,
            timeoutMs: 15 * 60_000,
          })),
        );
        const hasCompose = await access(path.join(project, 'docker-compose.yml')).then(
          () => true,
          () => false,
        );
        // Only recipes that ship a Compose file get this check.
        if (hasCompose && hasDocker) {
          const compose = await execa('docker', ['compose', 'config', '--quiet'], {
            cwd: project,
            reject: false,
          });
          rows.push({ name: 'docker compose config', status: compose.failed ? 'FAIL' : 'PASS' });
        } else if (hasCompose) {
          rows.push({
            name: 'docker compose config',
            status: 'BLOCKED',
            output: 'docker not installed',
          });
        }
      } else {
        for (const step of recipe.verify) rows.push({ name: step.name, status: 'NOT RUN' });
      }
    } finally {
      // On Windows a just-exited process can still hold a file; a failed cleanup must not hide the results.
      if (!values.keep) {
        await rm(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 }).catch(
          (error) => console.warn(`warning: could not remove ${work}: ${error.message}`),
        );
      }
    }
    for (const row of rows) {
      const secs = row.durationMs === undefined ? '' : ` (${(row.durationMs / 1000).toFixed(1)}s)`;
      console.log(`${row.status.padEnd(8)} ${row.name}${secs}`);
      if (row.status === 'FAIL' && row.output) console.log(row.output);
      if (row.status === 'BLOCKED' && row.output) console.log(`         ${row.output}`);
    }
    report.push({ label, rows });
  }
}

// In GitHub Actions, also write the results as a table on the run's summary page.
if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = ['| Recipe / package manager | Check | Result |', '| --- | --- | --- |'];
  for (const { label, rows } of report) {
    for (const row of rows) lines.push(`| ${label} | ${row.name} | ${row.status} |`);
  }
  await appendFile(
    process.env.GITHUB_STEP_SUMMARY,
    `## Recipe verification\n\n${lines.join('\n')}\n`,
  );
}

const failed = report.filter((r) => r.rows.some((row) => row.status === 'FAIL'));
console.log(`\n${report.length - failed.length}/${report.length} recipe runs passed.`);
if (failed.length > 0) process.exit(1);
