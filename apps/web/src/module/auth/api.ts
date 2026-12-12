import type {
  AuthSession,
  CreateRoleInput,
  CreateUserInput,
  LoginInput,
  Role,
  SetRolePermissionsInput,
  SetUserRolesInput,
  UpdateRoleInput,
  UserSummary,
} from '@starter/shared/auth';
import {
  AuthenticatedUserResponseSchema,
  PermissionsResponseSchema,
  RoleResponseSchema,
  RolesResponseSchema,
  SessionResponseSchema,
  UserResponseSchema,
  UsersResponseSchema,
} from '@starter/shared/auth';
import { ErrorResponseSchema, MessageResponseSchema } from '@starter/shared/http';

type Parser<T> = { parse(value: unknown): T };

export class ApiError extends Error {
  readonly errors: readonly string[];
  readonly status: number;

  constructor(status: number, message: string, errors: readonly string[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

let currentSession: AuthSession | null = null;
let refreshPromise: Promise<AuthSession | null> | null = null;
let sessionListener: ((session: AuthSession | null) => void) | undefined;

function publishSession(next: AuthSession | null): void {
  currentSession = next;
  sessionListener?.(next);
}

export function subscribeToSession(listener: (session: AuthSession | null) => void): () => void {
  sessionListener = listener;
  return () => {
    if (sessionListener === listener) sessionListener = undefined;
  };
}

export function errorDetails(error: unknown): {
  readonly errors: readonly string[];
  readonly message: string;
} {
  if (error instanceof ApiError) return { message: error.message, errors: error.errors };
  return {
    message: error instanceof Error ? error.message : 'The request failed.',
    errors: [],
  };
}

async function readError(response: Response): Promise<ApiError> {
  try {
    const body = ErrorResponseSchema.parse(await response.json());
    return new ApiError(response.status, body.message, body.errors ?? []);
  } catch {
    return new ApiError(response.status, `The request failed with status ${response.status}.`);
  }
}

async function request<T>(
  path: string,
  parser: Parser<T>,
  init: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (currentSession) headers.set('Authorization', `Bearer ${currentSession.accessToken}`);

  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers,
  });

  if (response.status === 401 && retry) {
    const refreshed = await refreshSession();
    if (refreshed) return request(path, parser, init, false);
  }

  if (!response.ok) throw await readError(response);
  return parser.parse(await response.json());
}

export async function login(input: LoginInput): Promise<AuthSession> {
  const response = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!response.ok) throw await readError(response);
  const session = SessionResponseSchema.parse(await response.json()).data;
  publishSession(session);
  return session;
}

export async function refreshSession(): Promise<AuthSession | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const response = await fetch('/api/auth/refresh', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!response.ok) {
      publishSession(null);
      return null;
    }
    const session = SessionResponseSchema.parse(await response.json()).data;
    publishSession(session);
    return session;
  })()
    .catch(() => {
      publishSession(null);
      return null;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

export async function logout(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: '{}',
    });
  } finally {
    publishSession(null);
  }
}

export async function fetchMe() {
  return (await request('/api/auth/me', AuthenticatedUserResponseSchema)).data;
}

export async function fetchPermissions() {
  return (await request('/api/auth/permissions', PermissionsResponseSchema)).data;
}

export async function fetchRoles(): Promise<Role[]> {
  return (await request('/api/auth/roles', RolesResponseSchema)).data;
}

export async function createRole(input: CreateRoleInput): Promise<Role> {
  return (
    await request('/api/auth/roles', RoleResponseSchema, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).data;
}

export async function updateRole(roleId: string, input: UpdateRoleInput): Promise<Role> {
  return (
    await request(`/api/auth/roles/${roleId}`, RoleResponseSchema, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).data;
}

export async function deleteRole(roleId: string): Promise<void> {
  await request(`/api/auth/roles/${roleId}`, MessageResponseSchema, { method: 'DELETE' });
}

export async function setRolePermissions(
  roleId: string,
  input: SetRolePermissionsInput,
): Promise<Role> {
  return (
    await request(`/api/auth/roles/${roleId}/permissions`, RoleResponseSchema, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).data;
}

export async function fetchUsers(): Promise<UserSummary[]> {
  return (await request('/api/auth/users', UsersResponseSchema)).data;
}

export async function createUser(input: CreateUserInput): Promise<UserSummary> {
  return (
    await request('/api/auth/users', UserResponseSchema, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).data;
}

export async function setUserRoles(userId: string, input: SetUserRolesInput): Promise<UserSummary> {
  return (
    await request(`/api/auth/users/${userId}/roles`, UserResponseSchema, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
  ).data;
}

export const authKeys = {
  me: ['auth', 'me'] as const,
  permissions: ['auth', 'permissions'] as const,
  roles: ['auth', 'roles'] as const,
  users: ['auth', 'users'] as const,
};
