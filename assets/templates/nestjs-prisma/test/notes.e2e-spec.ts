import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './test-app.js';

const MISSING_ID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';

describe('/api/notes', () => {
  let app: NestExpressApplication;
  let http: ReturnType<NestExpressApplication['getHttpServer']>;

  beforeAll(async () => {
    app = await createTestApp();
    http = app.getHttpServer();
  });

  beforeEach(async () => {
    await app.get(PrismaService).note.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates, reads, updates and deletes a note', async () => {
    const created = await request(http)
      .post('/api/notes')
      .send({ title: '  First  ', body: 'Hello' })
      .expect(201);
    expect(created.body).toMatchObject({ title: 'First', body: 'Hello' });
    expect(created.body.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(Object.keys(created.body).sort()).toEqual([
      'body',
      'createdAt',
      'id',
      'title',
      'updatedAt',
    ]);
    const id = created.body.id as string;

    await request(http)
      .get(`/api/notes/${id}`)
      .expect(200)
      .expect((res) => expect(res.body.title).toBe('First'));

    await request(http)
      .patch(`/api/notes/${id}`)
      .send({ body: 'Changed' })
      .expect(200)
      .expect((res) =>
        expect(res.body).toMatchObject({ title: 'First', body: 'Changed' }),
      );

    await request(http).delete(`/api/notes/${id}`).expect(204, '');
    await request(http).get(`/api/notes/${id}`).expect(404);
  });

  it('lists notes newest first, with pagination', async () => {
    for (const title of ['one', 'two', 'three']) {
      await request(http).post('/api/notes').send({ title }).expect(201);
    }
    const response = await request(http)
      .get('/api/notes?page=1&limit=2')
      .expect(200);
    expect(response.body).toMatchObject({ page: 1, limit: 2, total: 3 });
    expect(
      (response.body.items as { title: string }[]).map((n) => n.title),
    ).toEqual(['three', 'two']);
  });

  it('rejects invalid input with the validation error shape', async () => {
    const response = await request(http)
      .post('/api/notes')
      .send({ title: '', owner: 'someone-else' })
      .expect(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: 'title' })]),
    );

    await request(http).get('/api/notes?limit=500').expect(400);
    await request(http).patch(`/api/notes/${MISSING_ID}`).send({}).expect(400);
    await request(http)
      .get('/api/notes/not-a-uuid')
      .expect(400)
      .expect((res) =>
        expect(res.body.error.details).toEqual([
          { path: '', message: 'Invalid note id' },
        ]),
      );
  });

  it('returns 404 for notes that do not exist', async () => {
    for (const method of ['get', 'patch', 'delete'] as const) {
      const response = await request(http)
        [method](`/api/notes/${MISSING_ID}`)
        .send(method === 'patch' ? { title: 'x' } : undefined)
        .expect(404);
      expect(response.body).toEqual({
        error: { code: 'NOT_FOUND', message: 'Note not found' },
      });
    }
  });

  it('rejects malformed and oversized JSON bodies', async () => {
    const malformed = await request(http)
      .post('/api/notes')
      .set('Content-Type', 'application/json')
      .send('{"title":')
      .expect(400);
    expect(malformed.body.error.code).toBe('BAD_REQUEST');

    const oversized = await request(http)
      .post('/api/notes')
      .send({ title: 'big', body: 'x'.repeat(200_000) })
      .expect(413);
    expect(oversized.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
