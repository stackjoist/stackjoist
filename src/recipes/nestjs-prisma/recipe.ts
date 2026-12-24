import { templateOps } from '../assets.js';
import type { Recipe, RecipeContext } from '../types.js';
import { overlayOps, removeOps, upstreamOps } from '../upstream.js';
import { UPSTREAM } from './upstream.js';

// Version ranges the generated project was verified with (see docs/COMPATIBILITY.md).
// Upstream's own ranges are kept as the Nest CLI writes them; the rest is the overlay.
// Change them only together with a full recipe verification run.
const PRISMA = '^7.10.1';

const dependencies = {
  '@nestjs/common': '^12.0.1',
  '@nestjs/core': '^12.0.1',
  '@nestjs/platform-express': '^12.0.1',
  '@prisma/adapter-pg': PRISMA,
  '@prisma/client': PRISMA,
  helmet: '^9.0.0',
  'reflect-metadata': '^0.2.2',
  rxjs: '^7.8.1',
  zod: '^4.6.7',
};

const devDependencies = {
  '@nestjs/cli': '^12.0.0',
  '@nestjs/schematics': '^12.0.0',
  '@nestjs/testing': '^12.0.1',
  '@prisma/dev': '^0.24.17',
  '@types/express': '^5.0.0',
  '@types/node': '^24.0.0',
  '@types/supertest': '^7.0.0',
  '@vitest/coverage-v8': '^5.1.2',
  oxlint: '^1.58.0',
  'oxlint-tsgolint': '^7.0.2001',
  prettier: '^3.4.2',
  prisma: PRISMA,
  'source-map-support': '^0.5.21',
  supertest: '^7.0.0',
  typescript: '^6.0.2',
  vite: '^8.0.0',
  vitest: '^5.1.2',
};

// pnpm (>= 10.26) only runs dependency install scripts that are explicitly allowed, and
// pnpm 11+ fails the install for unreviewed ones. Neither script is needed here: npm 12
// blocks them too, and the full verification passes without them (ADR-019).
const PNPM_BUILD_POLICY = `# Dependency install scripts reviewed by StackJoist. See https://pnpm.io/settings/build
allowBuilds:
  # Only checks the Node.js version.
  prisma: false
  # Downloads engine files ahead of time; the Prisma CLI fetches what it needs on first use.
  '@prisma/engines': false
`;

/** Upstream samples the overlay replaces with the notes module. */
const REMOVED = [
  'src/app.controller.spec.ts',
  'src/app.controller.ts',
  'src/app.service.ts',
  'test/app.e2e-spec.ts',
] as const;

/** PostgreSQL database names: up to 63 bytes; other characters made safe for URLs and Compose. */
export function postgresDatabaseName(projectName: string): string {
  return projectName.replace(/[^a-z0-9_-]/g, '_').slice(0, 63);
}

function packageJson({ projectName }: RecipeContext): string {
  const manifest = {
    name: projectName,
    version: '0.1.0',
    private: true,
    license: 'UNLICENSED',
    type: 'module',
    engines: { node: '^22.12.0 || ^24.0.0 || >=26.0.0' },
    scripts: {
      postinstall: 'prisma generate',
      build: 'prisma generate && nest build',
      start: 'nest start',
      'start:dev': 'nest start --watch',
      'start:debug': 'nest start --debug --watch',
      'start:prod': 'node dist/main.js',
      typecheck: 'tsc --noEmit',
      lint: 'oxlint --type-aware --deny-warnings src/ test/',
      format: 'prettier --write .',
      'format:check': 'prettier --check .',
      test: 'vitest run',
      'test:watch': 'vitest',
      'test:cov': 'vitest run --coverage',
      'test:e2e': 'vitest run --config ./vitest.config.e2e.ts',
      'db:migrate': 'prisma migrate dev',
      'db:deploy': 'prisma migrate deploy',
      'db:studio': 'prisma studio',
    },
    dependencies,
    devDependencies,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export const nestjsPrisma: Recipe = {
  id: 'nestjs-prisma',
  title: 'NestJS + PostgreSQL (Prisma)',
  description: `REST API: Nest CLI ${UPSTREAM.version} (ESM) + Prisma 7, Zod validation, Vitest + Supertest`,
  packageManagers: ['npm', 'pnpm'],
  async plan(ctx) {
    const overlay = await templateOps('nestjs-prisma', {
      substitute: ['README.md', '.env.example', 'docker-compose.yml'],
      values: {
        projectName: ctx.projectName,
        packageManager: ctx.packageManager,
        dbName: postgresDatabaseName(ctx.projectName),
      },
    });
    return {
      ops: [
        ...upstreamOps(UPSTREAM, ctx.packageManager),
        ...removeOps(REMOVED),
        { kind: 'write', path: 'package.json', content: packageJson(ctx), replace: true },
        ...(ctx.packageManager === 'pnpm'
          ? [{ kind: 'write' as const, path: 'pnpm-workspace.yaml', content: PNPM_BUILD_POLICY }]
          : []),
        ...overlayOps(UPSTREAM, overlay),
      ],
    };
  },
  nextSteps: ({ packageManager }) => [
    'docker compose up -d      # local PostgreSQL (or set DATABASE_URL to your own)',
    'cp .env.example .env',
    `${packageManager} run db:deploy`,
    `${packageManager} run start:dev`,
    `${packageManager} test && ${packageManager} run test:e2e`,
  ],
  verify: [
    { name: 'typecheck', script: 'typecheck' },
    { name: 'lint', script: 'lint' },
    { name: 'format', script: 'format:check' },
    { name: 'test', script: 'test' },
    { name: 'test:e2e (PostgreSQL)', script: 'test:e2e' },
    { name: 'build', script: 'build' },
  ],
};
