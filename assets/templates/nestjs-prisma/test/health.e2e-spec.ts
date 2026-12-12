import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './test-app.js';

describe('health and HTTP basics', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ CORS_ORIGINS: 'https://app.example' });
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports liveness and readiness', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200, { status: 'ok' });
    await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200, { status: 'ready' });
  });

  it('sets security headers and hides the framework', async () => {
    const response = await request(app.getHttpServer()).get('/health');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('allows only the configured CORS origins', async () => {
    const allowed = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'https://app.example');
    expect(allowed.headers['access-control-allow-origin']).toBe(
      'https://app.example',
    );
    const other = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('answers unknown routes with the standard error shape', async () => {
    const response = await request(app.getHttpServer())
      .get('/nope')
      .expect(404);
    expect(response.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Cannot GET /nope' },
    });
  });

  it('reports not ready when the database is unreachable', async () => {
    const prisma = app.get(PrismaService);
    const original = prisma.isReady.bind(prisma);
    prisma.isReady = () => Promise.resolve(false);
    try {
      await request(app.getHttpServer())
        .get('/health/ready')
        .expect(503, { status: 'not_ready' });
    } finally {
      prisma.isReady = original;
    }
  });
});
