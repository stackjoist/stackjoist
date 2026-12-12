import { ConsoleLogger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { loadEnv, logLevels } from './config/env.js';

// A missing .env is fine: the real environment (CI, production) is used instead.
try {
  process.loadEnvFile();
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
}

const env = loadEnv();
const logger = new ConsoleLogger({
  logLevels: logLevels(env.LOG_LEVEL),
  json: env.NODE_ENV === 'production',
});

let app: NestExpressApplication | undefined;
try {
  app = await NestFactory.create<NestExpressApplication>(
    AppModule.register(env),
    { logger, abortOnError: false },
  );
  configureApp(app, env);
  // Closes the HTTP server and database connections on SIGINT/SIGTERM.
  app.enableShutdownHooks();
  await app.listen(env.PORT, env.HOST);
} catch (error) {
  // For example an unreachable database: one clear line instead of a stack dump.
  logger.fatal(
    `Startup failed: ${error instanceof Error ? error.message.trim() : String(error)}`,
    'Bootstrap',
  );
  await app?.close().catch(() => undefined);
  process.exitCode = 1;
}
