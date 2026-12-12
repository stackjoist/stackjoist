import type { PlanOp } from '../../core/plan.js';
import { execPackageCommand } from '../../core/pm.js';
import { templateOps } from '../assets.js';
import type { Recipe, RecipeContext } from '../types.js';
import { UPSTREAM } from './upstream.js';

// Version ranges the generated project was verified with (see docs/COMPATIBILITY.md).
// Upstream's own ranges are kept as create-vite writes them; the rest is the overlay.
// Change them only together with a full recipe verification run.
const dependencies = {
  react: '^19.3.1',
  'react-dom': '^19.3.1',
};

const devDependencies = {
  '@axe-core/playwright': '^4.14.1',
  '@playwright/test': '^1.66.0',
  '@tailwindcss/vite': '^4.3.5',
  '@testing-library/dom': '^10.4.2',
  '@testing-library/jest-dom': '^8.0.0',
  '@testing-library/react': '^16.3.3',
  '@testing-library/user-event': '^14.6.15',
  '@types/node': '^26.6.6',
  '@types/react': '^19.3.0',
  '@types/react-dom': '^19.3.0',
  '@vitejs/plugin-react': '^6.3.0',
  jsdom: '^31.2.0',
  oxlint: '^1.94.0',
  prettier: '^3.10.2',
  tailwindcss: '^4.3.5',
  typescript: '~7.0.2',
  vite: '^8.4.0',
  vitest: '^5.1.2',
};

/** Upstream files the overlay does not use (the demo page's styles and images). */
const REMOVED = [
  'public/icons.svg',
  'src/App.css',
  'src/assets/hero.png',
  'src/assets/react.svg',
  'src/assets/vite.svg',
] as const;

const GENERATE_TIMEOUT_MS = 5 * 60_000;

function packageJson({ projectName }: RecipeContext): string {
  const manifest = {
    name: projectName,
    private: true,
    version: '0.1.0',
    type: 'module',
    engines: { node: '>=22.12.0' },
    scripts: {
      dev: 'vite',
      build: 'tsc -b && vite build',
      preview: 'vite preview',
      typecheck: 'tsc -b',
      lint: 'oxlint --deny-warnings',
      format: 'prettier --write .',
      'format:check': 'prettier --check .',
      test: 'vitest run',
      'test:watch': 'vitest',
      'e2e:install': 'playwright install chromium',
      e2e: 'playwright test',
    },
    dependencies,
    devDependencies,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export const viteReact: Recipe = {
  id: 'vite-react',
  title: 'Vite + React + Tailwind',
  description: `SPA: create-vite ${UPSTREAM.version} (react-ts) + Tailwind 4, themes, Vitest, Playwright + axe`,
  packageManagers: ['npm', 'pnpm'],
  async plan(ctx) {
    const generate = execPackageCommand(
      ctx.packageManager,
      `${UPSTREAM.package}@${UPSTREAM.version}`,
      [UPSTREAM.dir, ...UPSTREAM.args],
    );
    const overlay = await templateOps('vite-react', {
      substitute: ['README.md', 'index.html'],
      values: { projectName: ctx.projectName, packageManager: ctx.packageManager },
    });
    const ops: PlanOp[] = [
      {
        kind: 'run',
        label: `Generating the base project with ${UPSTREAM.package}@${UPSTREAM.version}`,
        file: generate.file,
        args: generate.args,
        timeoutMs: GENERATE_TIMEOUT_MS,
      },
      {
        kind: 'expect-tree',
        dir: UPSTREAM.dir,
        source: `${UPSTREAM.package}@${UPSTREAM.version}`,
        files: UPSTREAM.files,
      },
      { kind: 'hoist', from: UPSTREAM.dir },
      ...REMOVED.map((path) => ({ kind: 'remove' as const, path })),
      { kind: 'write', path: 'package.json', content: packageJson(ctx), replace: true },
      ...overlay.map((op) => (op.path in UPSTREAM.files ? { ...op, replace: true } : op)),
    ];
    return { ops };
  },
  nextSteps: ({ packageManager }) => [
    `${packageManager} run dev`,
    `${packageManager} test`,
    `${packageManager} run e2e:install   # once: downloads Chromium for the end-to-end tests`,
    `${packageManager} run build && ${packageManager} run e2e`,
  ],
  verify: [
    { name: 'typecheck', script: 'typecheck' },
    { name: 'lint', script: 'lint' },
    { name: 'format', script: 'format:check' },
    { name: 'test', script: 'test' },
    { name: 'build', script: 'build' },
    { name: 'e2e browser install', script: 'e2e:install' },
    { name: 'e2e (Playwright + axe)', script: 'e2e' },
  ],
};
