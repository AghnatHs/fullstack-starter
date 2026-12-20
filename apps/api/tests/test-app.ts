import type { Database } from '@starter/db';
import { createApp, type AppDependencies } from '../src/app';

// Tests that do not call auth routes never query this database.
const unusedDatabase = {} as Database;

export function createTestApp(overrides: Partial<AppDependencies> = {}) {
  return createApp({
    auth: {
      jwtSecret: 'test-secret-that-is-longer-than-32-characters',
      secureCookies: false,
    },
    checkDatabase: async () => {},
    db: unusedDatabase,
    rateLimiter: () => Promise.resolve({ allowed: true, remaining: 1 }),
    trustedProxies: [],
    logRequests: false,
    ...overrides,
  });
}
