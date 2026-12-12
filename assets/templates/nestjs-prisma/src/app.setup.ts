import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { validationException } from './common/api.exception.js';
import { HttpErrorFilter } from './common/http-error.filter.js';
import type { Env } from './config/env.js';

/** Everything the HTTP app needs besides its modules. Shared by main.ts and the e2e tests. */
export function configureApp(app: NestExpressApplication, env: Env): void {
  app.use(helmet());
  // No allowed origins means no cross-origin access at all.
  app.enableCors({
    origin: env.CORS_ORIGINS.length > 0 ? env.CORS_ORIGINS : false,
  });
  app.useBodyParser('json', { limit: '100kb' });
  app.useGlobalPipes(
    new StandardSchemaValidationPipe({ exceptionFactory: validationException }),
  );
  app.useGlobalFilters(new HttpErrorFilter());
}
