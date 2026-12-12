import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiException } from './api.exception.js';

export interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

/** Errors that body-parser marks as safe to show (invalid JSON, body too large). */
function isExposableClientError(
  error: unknown,
): error is { status: number; message: string } {
  if (typeof error !== 'object' || error === null) return false;
  const { status, expose } = error as { status?: unknown; expose?: unknown };
  return (
    typeof status === 'number' &&
    status >= 400 &&
    status < 500 &&
    expose === true
  );
}

/** The code for a status, such as NOT_FOUND for 404. */
function codeFor(status: number): string {
  const name = (HttpStatus as Record<number, string | undefined>)[status];
  return name ?? `HTTP_${status}`;
}

export function toErrorResponse(exception: unknown): {
  status: number;
  body: ErrorBody;
} {
  if (exception instanceof ApiException) {
    const status = exception.getStatus();
    return {
      status,
      body: {
        error: {
          code: exception.code,
          message: exception.message,
          ...(exception.details === undefined
            ? {}
            : { details: exception.details }),
        },
      },
    };
  }
  // A plain 500 may carry internal details; other statuses are chosen on purpose.
  if (exception instanceof HttpException && exception.getStatus() !== 500) {
    const status = exception.getStatus();
    return {
      status,
      body: { error: { code: codeFor(status), message: exception.message } },
    };
  }
  if (isExposableClientError(exception)) {
    return {
      status: exception.status,
      body: {
        error: { code: codeFor(exception.status), message: exception.message },
      },
    };
  }
  return {
    status: 500,
    body: {
      error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
    },
  };
}

/**
 * Gives every error response the same shape:
 * `{ "error": { "code", "message", "details"? } }`.
 * Unknown errors are bugs or infrastructure failures: logged, never leaked.
 */
@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const { status, body } = toErrorResponse(exception);
    if (status >= 500) {
      this.logger.error(
        'Unhandled error',
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    host.switchToHttp().getResponse<Response>().status(status).json(body);
  }
}
