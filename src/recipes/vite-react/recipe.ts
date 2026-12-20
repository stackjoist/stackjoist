import { templateOps } from '../assets.js';
import type { Recipe, RecipeContext } from '../types.js';
import { overlayOps, removeOps, upstreamOps } from '../upstream.js';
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
  '@types/node': '^26.6.12',
  '@types/react': '^19.3.3',
  '@types/react-dom': '^19.3.0',
  '@vitejs/plugin-react': '^6.3.1',
  jsdom: '^31.2.0',
  oxlint: '^1.97.0',
  prettier: '^3.10.2',
  tailwindcss: '^4.3.5',
  typescript: '~7.0.2',
  vite: '^8.4.3',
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
    const overlay = await templateOps('vite-react', {
      substitute: ['README.md', 'index.html'],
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
