import { describe, expect, test } from 'bun:test';
import { createTestApp } from './test-app';

describe('health endpoints', () => {
  test('liveness stays available when database access fails', async () => {
    const app = createTestApp({
      checkDatabase: () => Promise.reject(new Error('Database is offline')),
    });
    const response = await app.request('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      statusCode: 200,
      message: 'Service is healthy.',
      data: { status: 'ok' },
    });
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  test('readiness reports outage without leaking credentials and recovers on the next request', async () => {
    let available = false;
    const app = createTestApp({
      checkDatabase: () =>
        available
          ? Promise.resolve()
          : Promise.reject(new Error('postgres://admin:private-password@database/internal')),
    });

    const unavailable = await app.request('/api/ready');
    expect(unavailable.status).toBe(503);
    expect(await unavailable.json()).toEqual({
      success: false,
      statusCode: 503,
      message: 'Database is unavailable.',
    });
    expect(unavailable.headers.get('cache-control')).toBe('no-store');

    available = true;
    const recovered = await app.request('/api/ready');
    expect(recovered.status).toBe(200);
    expect(await recovered.json()).toEqual({
      success: true,
      statusCode: 200,
      message: 'Service is ready.',
      data: { status: 'ready', database: 'up' },
    });
    expect(recovered.headers.get('cache-control')).toBe('no-store');
  });
});
