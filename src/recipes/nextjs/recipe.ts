import { templateOps } from '../assets.js';
import type { Recipe, RecipeContext } from '../types.js';
import { overlayOps, removeOps, upstreamOps } from '../upstream.js';
import { UPSTREAM } from './upstream.js';

// Version ranges the generated project was verified with (see docs/COMPATIBILITY.md).
// Upstream's own pins and ranges are kept as create-next-app writes them, except
// @types/node (^20 upstream), raised to ^22 to match the Node.js floor and Vitest's
// peer range. The rest is the overlay. Change them only together with a full recipe
// verification run.
const dependencies = {
  next: '16.5.1',
  react: '19.3.1',
  'react-dom': '19.3.1',
};

const devDependencies = {
  '@axe-core/playwright': '^4.14.1',
  '@playwright/test': '^1.66.0',
  '@tailwindcss/turbopack': '4.3.3',
  '@testing-library/dom': '^10.4.2',
  '@testing-library/jest-dom': '^8.0.0',
  '@testing-library/react': '^16.3.3',
  '@testing-library/user-event': '^14.6.15',
  '@types/node': '^22',
  '@types/react': '^19',
  '@types/react-dom': '^19',
  eslint: '^10',
  'eslint-config-next': '16.5.1',
  jsdom: '^31.2.0',
  prettier: '^3.10.2',
  tailwindcss: '4.3.3',
  typescript: '^5',
  vitest: '^5.1.2',
};

/** Upstream files the overlay does not use (the demo page's images). */
const REMOVED = [
  'public/file.svg',
  'public/globe.svg',
  'public/next.svg',
  'public/vercel.svg',
  'public/window.svg',
] as const;

function packageJson({ projectName }: RecipeContext): string {
  const manifest = {
    name: projectName,
    version: '0.1.0',
    private: true,
    engines: { node: '>=22.12.0' },
    scripts: {
      dev: 'next dev',
      build: 'next build',
      start: 'next start',
      typecheck: 'next typegen && tsc --noEmit',
      lint: 'eslint --max-warnings 0',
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

export const nextjs: Recipe = {
  id: 'nextjs',
  title: 'Next.js + Tailwind',
  description: `App Router: create-next-app ${UPSTREAM.version} + Tailwind 4, themes, Vitest, Playwright + axe`,
  packageManagers: ['npm', 'pnpm'],
  async plan(ctx) {
    const overlay = await templateOps('nextjs', {
      substitute: ['README.md', 'app/layout.tsx'],
      values: { projectName: ctx.projectName, packageManager: ctx.packageManager },
    });
    return {
      ops: [
        ...upstreamOps(UPSTREAM, ctx.packageManager),
        ...removeOps(REMOVED),
        { kind: 'write', path: 'package.json', content: packageJson(ctx), replace: true },
        ...overlayOps(UPSTREAM, overlay),
      ],
    };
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
