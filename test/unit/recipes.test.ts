import { describe, expect, it } from 'vitest';
import type { WriteFileOp } from '../../src/core/plan.js';
import { templateOps } from '../../src/recipes/assets.js';
import { databaseName, expressMongoose } from '../../src/recipes/express-mongoose/recipe.js';
import { recipes } from '../../src/recipes/registry.js';
import { nextjs } from '../../src/recipes/nextjs/recipe.js';
import { UPSTREAM as NEXT_UPSTREAM } from '../../src/recipes/nextjs/upstream.js';
import type { Recipe } from '../../src/recipes/types.js';
import type { Upstream } from '../../src/recipes/upstream.js';
import { viteReact } from '../../src/recipes/vite-react/recipe.js';
import { UPSTREAM as VITE_UPSTREAM } from '../../src/recipes/vite-react/upstream.js';

function writes(ops: { kind: string }[]): WriteFileOp[] {
  return ops.filter((op): op is WriteFileOp => op.kind === 'write');
}

function text(op: WriteFileOp | undefined): string {
  if (!op) throw new Error('missing file');
  return typeof op.content === 'string' ? op.content : Buffer.from(op.content).toString('utf8');
}

describe('registry', () => {
  it('has unique ids and at least one verify step per recipe', () => {
    const ids = recipes.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const recipe of recipes) expect(recipe.verify.length).toBeGreaterThan(0);
  });
});

describe('templateOps', () => {
  it('restores .gitignore, which npm would otherwise drop from the package', async () => {
    const paths = (await templateOps('express-mongoose', { substitute: [], values: {} })).map(
      (op) => op.path,
    );
    expect(paths).toContain('.gitignore');
    expect(paths).not.toContain('_gitignore');
  });

  it('fails on unknown placeholders instead of shipping them', async () => {
    await expect(
      templateOps('express-mongoose', { substitute: ['README.md'], values: {} }),
    ).rejects.toThrow(/unknown placeholder \{\{projectName\}\}/);
  });

  it('fails when a file to substitute does not exist', async () => {
    await expect(
      templateOps('express-mongoose', { substitute: ['nope.md'], values: {} }),
    ).rejects.toThrow(/nope\.md/);
  });
});

describe('express-mongoose recipe', () => {
  it('generates a complete project for npm', async () => {
    const ops = writes(
      (await expressMongoose.plan({ projectName: 'my.api', packageManager: 'npm' })).ops,
    );
    const paths = ops.map((op) => op.path);
    for (const expected of [
      'package.json',
      '.gitignore',
      '.env.example',
      'docker-compose.yml',
      'src/server.ts',
      'src/app.ts',
      'test/integration/notes.test.ts',
    ]) {
      expect(paths).toContain(expected);
    }
    expect(paths).not.toContain('.env');
    expect(paths).not.toContain('pnpm-workspace.yaml');

    const manifest = JSON.parse(text(ops.find((op) => op.path === 'package.json'))) as {
      name: string;
      type: string;
      scripts: Record<string, string>;
    };
    expect(manifest.name).toBe('my.api');
    expect(manifest.type).toBe('module');
    for (const step of expressMongoose.verify) expect(manifest.scripts).toHaveProperty(step.script);

    expect(text(ops.find((op) => op.path === '.env.example'))).toContain(
      'MONGODB_URI=mongodb://127.0.0.1:27017/my_api',
    );
    for (const op of ops.filter((o) => typeof o.content === 'string')) {
      expect(text(op), op.path).not.toMatch(/\{\{\w+\}\}/);
    }
  });

  it('adds a pnpm build-script policy only for pnpm', async () => {
    const ops = writes(
      (await expressMongoose.plan({ projectName: 'app', packageManager: 'pnpm' })).ops,
    );
    const policy = text(ops.find((op) => op.path === 'pnpm-workspace.yaml'));
    expect(policy).toContain('allowBuilds:');
    expect(policy).not.toContain(': true');
  });

  it.each([
    ['my-app', 'my-app'],
    ['my.app', 'my_app'],
    ['app_1', 'app_1'],
  ])('database name for %s is %s', (project, db) => {
    expect(databaseName(project)).toBe(db);
  });
});

const UPSTREAM_RECIPES: Array<{
  id: string;
  recipe: Recipe;
  upstream: Upstream;
  titleFile: string;
}> = [
  { id: viteReact.id, recipe: viteReact, upstream: VITE_UPSTREAM, titleFile: 'index.html' },
  { id: nextjs.id, recipe: nextjs, upstream: NEXT_UPSTREAM, titleFile: 'app/layout.tsx' },
];

describe.each(UPSTREAM_RECIPES)('$id upstream recipe', ({ recipe, upstream, titleFile }) => {
  it.each(['npm', 'pnpm'] as const)('runs the pinned generator with %s first', async (pm) => {
    const [first] = (await recipe.plan({ projectName: 'web', packageManager: pm })).ops;
    expect(first?.kind).toBe('run');
    if (first?.kind !== 'run') return;
    expect(first.file).toBe(pm);
    expect(first.args).toContain(`${upstream.package}@${upstream.version}`);
    expect(first.args).toContain(upstream.dir);
    expect(upstream.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(Object.keys(upstream.files).length).toBeGreaterThan(0);
  });

  it('checks the upstream output before touching it', async () => {
    const kinds = (await recipe.plan({ projectName: 'web', packageManager: 'npm' })).ops.map(
      (op) => op.kind,
    );
    expect(kinds.slice(0, 3)).toEqual(['run', 'expect-tree', 'hoist']);
  });

  it('replaces and removes only upstream files, and creates only new ones', async () => {
    const { ops } = await recipe.plan({ projectName: 'web', packageManager: 'npm' });
    for (const op of ops) {
      if (op.kind === 'remove') expect(upstream.files, op.path).toHaveProperty([op.path]);
      if (op.kind === 'write') {
        expect(op.path in upstream.files, op.path).toBe(op.replace === true);
      }
    }
    const paths = ops.flatMap((op) =>
      op.kind === 'write' || op.kind === 'remove' ? [op.path] : [],
    );
    expect(new Set(paths).size).toBe(paths.length);
  });

  it('writes a manifest with every verify script and no placeholders left', async () => {
    const ops = writes((await recipe.plan({ projectName: 'my-web', packageManager: 'pnpm' })).ops);
    const manifest = JSON.parse(text(ops.find((op) => op.path === 'package.json'))) as {
      name: string;
      scripts: Record<string, string>;
    };
    expect(manifest.name).toBe('my-web');
    for (const step of recipe.verify) expect(manifest.scripts).toHaveProperty(step.script);
    expect(text(ops.find((op) => op.path === titleFile))).toContain('my-web');
    expect(text(ops.find((op) => op.path === 'README.md'))).toContain('pnpm run dev');
    for (const op of ops.filter((o) => typeof o.content === 'string')) {
      expect(text(op), op.path).not.toMatch(/\{\{\w+\}\}/);
    }
  });
});

describe('vite-react recipe', () => {
  it('uses the same storage key in the inline script and in theme.ts', async () => {
    const ops = writes((await viteReact.plan({ projectName: 'web', packageManager: 'npm' })).ops);
    const key = /THEME_STORAGE_KEY = '(\w+)'/.exec(
      text(ops.find((op) => op.path === 'src/theme.ts')),
    )?.[1];
    expect(key).toBeDefined();
    expect(text(ops.find((op) => op.path === 'index.html'))).toContain(
      `localStorage.getItem('${key ?? ''}')`,
    );
  });
});

describe('nextjs recipe', () => {
  it('keeps the Next.js AGENTS.md and agent settings from upstream (owner decision)', async () => {
    const { ops } = await nextjs.plan({ projectName: 'web', packageManager: 'npm' });
    const touched = ops.flatMap((op) =>
      op.kind === 'write' || op.kind === 'remove' ? [op.path] : [],
    );
    expect(NEXT_UPSTREAM.files).toHaveProperty(['AGENTS.md']);
    expect(touched).not.toContain('AGENTS.md');
    expect(touched).not.toContain('next.config.ts');
  });

  it('does not load fonts from Google at build time', async () => {
    const ops = writes((await nextjs.plan({ projectName: 'web', packageManager: 'npm' })).ops);
    expect(text(ops.find((op) => op.path === 'app/layout.tsx'))).not.toContain('next/font/google');
  });
});
