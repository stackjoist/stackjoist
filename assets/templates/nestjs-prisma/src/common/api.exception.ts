import {
  HttpException,
  type StandardSchemaValidationPipeOptions,
} from '@nestjs/common';

type Issues = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0];

/** An HTTP error with a stable, machine-readable code that is safe to show the client. */
export class ApiException extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message, status);
  }
}

/** Used by the global validation pipe: one 400 response listing every issue. */
export function validationException(issues: Issues): ApiException {
  return new ApiException(
    400,
    'VALIDATION_ERROR',
    'Request validation failed',
    issues.map((issue) => ({
      path: (issue.path ?? [])
        .map((segment) =>
          typeof segment === 'object' ? String(segment.key) : String(segment),
        )
        .join('.'),
      message: issue.message,
    })),
  );
}
