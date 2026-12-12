import { Hono } from 'hono';
import type { Health, Readiness } from '@starter/shared/health';
import { AppError } from '../../lib/errors';
import { dataResponse } from '../../lib/http-response';

export function createHealthRoutes(checkDatabase: () => Promise<void>) {
  const routes = new Hono();

  routes.get('/health', (c) =>
    dataResponse(c, 200, 'Service is healthy.', { status: 'ok' } satisfies Health),
  );

  routes.get('/ready', async (c) => {
    try {
      await checkDatabase();
      return dataResponse(c, 200, 'Service is ready.', {
        status: 'ready',
        database: 'up',
      } satisfies Readiness);
    } catch {
      throw new AppError(503, 'Database is unavailable.');
    }
  });

  return routes;
}
