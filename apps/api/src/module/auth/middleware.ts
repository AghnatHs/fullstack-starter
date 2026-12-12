import type { DatabaseExecutor } from '@starter/db';
import type { PermissionKey } from '@starter/shared/auth';
import type { MiddlewareHandler } from 'hono';
import { AppError } from '../../lib/errors';
import { findUserById } from './auth.queries';
import { toAuthenticatedUser } from './domain/auth.mapper';
import { verifyAccessToken } from './token';

export type AuthGuardDependencies = {
  readonly db: DatabaseExecutor;
  readonly jwtKey: Uint8Array;
};

export function requireAuth(deps: AuthGuardDependencies): MiddlewareHandler {
  return async (c, next) => {
    const header = c.req.header('authorization');
    if (!header?.startsWith('Bearer ')) throw new AppError(401, 'Authentication required.');

    const token = header.slice('Bearer '.length).trim();
    if (!token) throw new AppError(401, 'Authentication required.');

    let userId: string;
    try {
      userId = await verifyAccessToken(deps.jwtKey, token);
    } catch {
      throw new AppError(401, 'The access token is invalid or expired.');
    }

    const user = await findUserById(deps.db, userId);
    if (!user) throw new AppError(401, 'Authentication required.');
    if (!user.isActive) throw new AppError(403, 'This account is disabled.');

    c.set('auth', toAuthenticatedUser(user));
    await next();
  };
}

export function requirePermission(permission: PermissionKey): MiddlewareHandler {
  return async (c, next) => {
    const auth = c.get('auth');
    if (!auth) throw new AppError(401, 'Authentication required.');
    if (!auth.permissions.includes(permission)) {
      throw new AppError(403, `Permission "${permission}" is required.`);
    }
    await next();
  };
}
