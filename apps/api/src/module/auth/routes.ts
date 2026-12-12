import type { Database } from '@starter/db';
import {
  CreateRoleSchema,
  CreateUserSchema,
  LoginSchema,
  LogoutSchema,
  RefreshSchema,
  SetRolePermissionsSchema,
  SetUserRolesSchema,
  UpdateRoleSchema,
} from '@starter/shared/auth';
import { type Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { AppError } from '../../lib/errors';
import { dataResponse, messageResponse } from '../../lib/http-response';
import { parseInput } from '../../lib/validation';
import { createRole } from './features/create-role';
import { createUser } from './features/create-user';
import { deleteRole } from './features/delete-role';
import { getCurrentUser } from './features/get-current-user';
import { listPermissions } from './features/list-permissions';
import { listRoles } from './features/list-roles';
import { listUsers } from './features/list-users';
import { login } from './features/login';
import { logout } from './features/logout';
import { refreshSession } from './features/refresh-session';
import { setRolePermissions } from './features/set-role-permissions';
import { setUserRoles } from './features/set-user-roles';
import { updateRole } from './features/update-role';
import { requireAuth, requirePermission } from './middleware';
import { REFRESH_COOKIE_NAME, REFRESH_TOKEN_TTL_SECONDS, tokenKey } from './token';

export type AuthDependencies = {
  readonly db: Database;
  readonly jwtSecret: string;
  readonly secureCookies: boolean;
};

const IdSchema = z.uuid();

export function createAuthRoutes(deps: AuthDependencies) {
  const routes = new Hono();
  const jwtKey = tokenKey(deps.jwtSecret);
  const auth = requireAuth({ db: deps.db, jwtKey });

  function writeRefreshCookie(c: Context, token: string) {
    setCookie(c, REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      maxAge: REFRESH_TOKEN_TTL_SECONDS,
      path: '/api/auth',
      sameSite: 'Strict',
      secure: deps.secureCookies,
    });
  }

  function clearRefreshCookie(c: Context) {
    deleteCookie(c, REFRESH_COOKIE_NAME, { path: '/api/auth', secure: deps.secureCookies });
  }

  routes.post('/login', async (c) => {
    const input = parseInput(LoginSchema, await c.req.json().catch(() => undefined));
    const session = await login(deps.db, jwtKey, input);
    writeRefreshCookie(c, session.refreshToken);
    return dataResponse(c, 200, 'Signed in.', session);
  });

  routes.post('/refresh', async (c) => {
    const input = parseInput(RefreshSchema, await c.req.json().catch(() => ({})));
    const token = input.refreshToken ?? getCookie(c, REFRESH_COOKIE_NAME);
    if (!token) throw new AppError(401, 'The refresh token is missing.');

    const session = await refreshSession(deps.db, jwtKey, token);
    writeRefreshCookie(c, session.refreshToken);
    return dataResponse(c, 200, 'Session refreshed.', session);
  });

  routes.post('/logout', async (c) => {
    const input = parseInput(LogoutSchema, await c.req.json().catch(() => ({})));
    const token = input.refreshToken ?? getCookie(c, REFRESH_COOKIE_NAME);
    if (token) await logout(deps.db, token);
    clearRefreshCookie(c);
    return messageResponse(c, 200, 'Signed out.');
  });

  routes.get('/me', auth, async (c) => {
    const user = await getCurrentUser(deps.db, c.get('auth').id);
    return dataResponse(c, 200, 'Current user loaded.', user);
  });

  routes.get('/permissions', auth, requirePermission('auth.roles.read'), (c) =>
    dataResponse(c, 200, 'Permissions loaded.', listPermissions()),
  );

  routes.get('/roles', auth, requirePermission('auth.roles.read'), async (c) =>
    dataResponse(c, 200, 'Roles loaded.', await listRoles(deps.db)),
  );

  routes.post('/roles', auth, requirePermission('auth.roles.manage'), async (c) => {
    const input = parseInput(CreateRoleSchema, await c.req.json().catch(() => undefined));
    return dataResponse(c, 201, 'Role created.', await createRole(deps.db, input));
  });

  routes.patch('/roles/:id', auth, requirePermission('auth.roles.manage'), async (c) => {
    const roleId = parseInput(IdSchema, c.req.param('id'), 'id');
    const input = parseInput(UpdateRoleSchema, await c.req.json().catch(() => undefined));
    return dataResponse(c, 200, 'Role updated.', await updateRole(deps.db, roleId, input));
  });

  routes.delete('/roles/:id', auth, requirePermission('auth.roles.manage'), async (c) => {
    const roleId = parseInput(IdSchema, c.req.param('id'), 'id');
    await deleteRole(deps.db, roleId);
    return messageResponse(c, 200, 'Role deleted.');
  });

  routes.put('/roles/:id/permissions', auth, requirePermission('auth.roles.manage'), async (c) => {
    const roleId = parseInput(IdSchema, c.req.param('id'), 'id');
    const input = parseInput(SetRolePermissionsSchema, await c.req.json().catch(() => undefined));
    return dataResponse(
      c,
      200,
      'Role permissions updated.',
      await setRolePermissions(deps.db, roleId, input),
    );
  });

  routes.get('/users', auth, requirePermission('auth.users.read'), async (c) =>
    dataResponse(c, 200, 'Users loaded.', await listUsers(deps.db)),
  );

  routes.post('/users', auth, requirePermission('auth.users.manage'), async (c) => {
    const input = parseInput(CreateUserSchema, await c.req.json().catch(() => undefined));
    return dataResponse(c, 201, 'User created.', await createUser(deps.db, input));
  });

  routes.put('/users/:id/roles', auth, requirePermission('auth.users.manage'), async (c) => {
    const userId = parseInput(IdSchema, c.req.param('id'), 'id');
    const input = parseInput(SetUserRolesSchema, await c.req.json().catch(() => undefined));
    return dataResponse(c, 200, 'User roles updated.', await setUserRoles(deps.db, userId, input));
  });

  return routes;
}
