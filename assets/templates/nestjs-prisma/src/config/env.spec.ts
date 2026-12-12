import { describe, expect, it } from 'vitest';
import { loadEnv, logLevels } from './env.js';

const DATABASE_URL = 'postgresql://user:pass@127.0.0.1:5432/app';

describe('loadEnv', () => {
  it('applies defaults', () => {
    const env = loadEnv({ DATABASE_URL });
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      CORS_ORIGINS: [],
      LOG_LEVEL: 'log',
    });
  });

  it('parses a comma-separated origin list', () => {
    const env = loadEnv({
      DATABASE_URL,
      CORS_ORIGINS: ' https://a.example , ,https://b.example',
    });
    expect(env.CORS_ORIGINS).toEqual([
      'https://a.example',
      'https://b.example',
    ]);
  });

  it('rejects a missing or non-PostgreSQL database URL', () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
    expect(() => loadEnv({ DATABASE_URL: 'mysql://x' })).toThrow(/postgresql/);
  });

  it('rejects an invalid port', () => {
    expect(() => loadEnv({ DATABASE_URL, PORT: '70000' })).toThrow(/PORT/);
  });

  it('never echoes the database URL in errors', () => {
    const secret = 'mysql://admin:s3cret@db.example/app';
    expect(() => loadEnv({ DATABASE_URL: secret })).toThrow(
      expect.not.objectContaining({
        message: expect.stringContaining('s3cret'),
      }),
    );
  });
});

describe('logLevels', () => {
  it('includes the chosen level and every more severe one', () => {
    expect(logLevels('warn')).toEqual(['warn', 'error', 'fatal']);
    expect(logLevels('verbose')).toHaveLength(6);
  });
});
