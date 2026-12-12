import { defineConfig } from 'prisma/config';

// Prisma 7 does not read .env itself. A missing .env is fine: the real
// environment (CI, production) provides DATABASE_URL instead.
try {
  process.loadEnvFile();
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env['DATABASE_URL'] },
});
