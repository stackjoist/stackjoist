import { execFile } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import { promisify } from 'node:util';
import { startPrismaDevServer } from '@prisma/dev';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

const run = promisify(execFile);

/** A port that is free right now, so tests never collide with a running server. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === 'object') resolve(address.port);
        else reject(new Error('Could not get a free port'));
      });
    });
  });
}

async function migrate(databaseUrl: string): Promise<void> {
  const prismaCli = path.join('node_modules', 'prisma', 'build', 'index.js');
  await run(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}

/**
 * Gives the e2e tests a migrated PostgreSQL database.
 *
 * By default it starts a throwaway in-process PostgreSQL (`@prisma/dev`, PGlite),
 * so no Docker or database server is needed. Set TEST_DATABASE_URL to run against
 * a real PostgreSQL instead (as in CI). Tests delete all rows, so never point it at
 * a database whose data you need.
 */
export default async function setup(
  project: TestProject,
): Promise<() => Promise<void>> {
  const external = process.env['TEST_DATABASE_URL'];
  if (external) {
    await migrate(external);
    project.provide('databaseUrl', external);
    return async () => {};
  }

  const server = await startPrismaDevServer({
    name: `e2e-${process.pid}`,
    port: await freePort(),
    databasePort: await freePort(),
    shadowDatabasePort: await freePort(),
    streamsPort: await freePort(),
  });
  try {
    await migrate(
      server.database.prismaORMConnectionString ??
        server.database.connectionString,
    );
  } catch (error) {
    await server.close();
    throw error;
  }
  project.provide('databaseUrl', server.database.connectionString);
  return () => server.close();
}
