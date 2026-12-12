import type { AuthenticatedUser } from '@starter/shared/auth';

declare module 'hono' {
  interface ContextVariableMap {
    auth: AuthenticatedUser;
  }
}
