import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Starts a throwaway PostgreSQL and applies the migrations (see the file).
    globalSetup: ['./test/global-setup.ts'],
    // The test files share one database, so they run one at a time.
    fileParallelism: false,
    hookTimeout: 60_000,
  },
});
