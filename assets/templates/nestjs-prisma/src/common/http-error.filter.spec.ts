import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { ApiException, validationException } from './api.exception.js';
import { toErrorResponse } from './http-error.filter.js';

describe('toErrorResponse', () => {
  it('keeps the code and details of an ApiException', () => {
    const response = toErrorResponse(
      new ApiException(409, 'CONFLICT', 'Already exists', { id: 1 }),
    );
    expect(response).toEqual({
      status: 409,
      body: {
        error: {
          code: 'CONFLICT',
          message: 'Already exists',
          details: { id: 1 },
        },
      },
    });
  });

  it('names the code after the status for Nest client errors', () => {
    expect(toErrorResponse(new NotFoundException('Note not found'))).toEqual({
      status: 404,
      body: { error: { code: 'NOT_FOUND', message: 'Note not found' } },
    });
    expect(toErrorResponse(new BadRequestException()).body.error.code).toBe(
      'BAD_REQUEST',
    );
  });

  it('keeps deliberate server error statuses other than 500', () => {
    expect(
      toErrorResponse(new ServiceUnavailableException('Try again later')),
    ).toEqual({
      status: 503,
      body: {
        error: { code: 'SERVICE_UNAVAILABLE', message: 'Try again later' },
      },
    });
  });

  it('passes through body-parser errors that are safe to show', () => {
    const error = Object.assign(new Error('request entity too large'), {
      status: 413,
      expose: true,
    });
    expect(toErrorResponse(error)).toEqual({
      status: 413,
      body: {
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'request entity too large',
        },
      },
    });
  });

  it('hides the details of server errors', () => {
    for (const error of [
      new Error('connection string postgres://secret'),
      new InternalServerErrorException('stack trace'),
      'a thrown string',
    ]) {
      expect(toErrorResponse(error)).toEqual({
        status: 500,
        body: {
          error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
        },
      });
    }
  });
});

describe('validationException', () => {
  it('lists each issue with a dotted path', () => {
    const exception = validationException([
      { message: 'Too long', path: ['title'] },
      { message: 'Required', path: [{ key: 'items' }, 0] },
      { message: 'Invalid' },
    ]);
    expect(exception.getStatus()).toBe(400);
    expect(exception.code).toBe('VALIDATION_ERROR');
    expect(exception.details).toEqual([
      { path: 'title', message: 'Too long' },
      { path: 'items.0', message: 'Required' },
      { path: '', message: 'Invalid' },
    ]);
  });
});
