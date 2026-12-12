import type { PermissionKey } from '@starter/shared/auth';
import { PermissionKeySchema } from '@starter/shared/auth';
import {
  type DatabaseExecutor,
  authRolePermissions,
  authRoles,
  authUserRoles,
  authUsers,
  count,
  eq,
  inArray,
} from '@starter/db';
import { NotFoundError } from '../../lib/errors';
import type { AuthUser } from './domain/auth-user';
import { type RoleRow, type UserRow, toAuthUser, toRole } from './domain/auth.mapper';
import type { Role } from './domain/role';

type RoleWithPermissionRow = RoleRow & { readonly permissionKey: string | null };

function permissionKey(value: string | null): PermissionKey | undefined {
  if (value === null) return undefined;
  const parsed = PermissionKeySchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

function groupRoles(rows: readonly RoleWithPermissionRow[]): Role[] {
  const roles = new Map<string, { row: RoleRow; permissions: PermissionKey[] }>();

  for (const row of rows) {
    const current = roles.get(row.id) ?? { row, permissions: [] };
    const permission = permissionKey(row.permissionKey);
    if (permission) current.permissions.push(permission);
    roles.set(row.id, current);
  }

  return [...roles.values()]
    .sort((left, right) => left.row.name.localeCompare(right.row.name))
    .map(({ row, permissions }) => toRole(row, permissions));
}

async function rolesForUser(db: DatabaseExecutor, userId: string): Promise<Role[]> {
  const rows = await db
    .select({
      id: authRoles.id,
      name: authRoles.name,
      description: authRoles.description,
      isSystem: authRoles.isSystem,
      createdAt: authRoles.createdAt,
      updatedAt: authRoles.updatedAt,
      permissionKey: authRolePermissions.permissionKey,
    })
    .from(authUserRoles)
    .innerJoin(authRoles, eq(authRoles.id, authUserRoles.roleId))
    .leftJoin(authRolePermissions, eq(authRolePermissions.roleId, authRoles.id))
    .where(eq(authUserRoles.userId, userId));

  return groupRoles(rows);
}

async function permissionsForRoles(
  db: DatabaseExecutor,
  roleIds: readonly string[],
): Promise<Map<string, PermissionKey[]>> {
  const result = new Map<string, PermissionKey[]>();
  if (roleIds.length === 0) return result;

  const rows = await db
    .select({
      roleId: authRolePermissions.roleId,
      permissionKey: authRolePermissions.permissionKey,
    })
    .from(authRolePermissions)
    .where(inArray(authRolePermissions.roleId, [...roleIds]));

  for (const row of rows) {
    const permission = permissionKey(row.permissionKey);
    if (!permission) continue;
    const permissions = result.get(row.roleId) ?? [];
    permissions.push(permission);
    result.set(row.roleId, permissions);
  }
  return result;
}

export async function findUserById(
  db: DatabaseExecutor,
  userId: string,
): Promise<AuthUser | undefined> {
  const [row] = await db.select().from(authUsers).where(eq(authUsers.id, userId)).limit(1);
  if (!row) return undefined;
  return toAuthUser(row, await rolesForUser(db, row.id));
}

export async function findUserByEmail(
  db: DatabaseExecutor,
  email: string,
): Promise<AuthUser | undefined> {
  const [row] = await db.select().from(authUsers).where(eq(authUsers.email, email)).limit(1);
  if (!row) return undefined;
  return toAuthUser(row, await rolesForUser(db, row.id));
}

export async function listRoles(db: DatabaseExecutor): Promise<Role[]> {
  const [roles, permissions] = await Promise.all([
    db.select().from(authRoles).orderBy(authRoles.name),
    db
      .select({
        roleId: authRolePermissions.roleId,
        permissionKey: authRolePermissions.permissionKey,
      })
      .from(authRolePermissions),
  ]);

  const permissionsByRole = new Map<string, PermissionKey[]>();
  for (const row of permissions) {
    const permission = permissionKey(row.permissionKey);
    if (!permission) continue;
    const keys = permissionsByRole.get(row.roleId) ?? [];
    keys.push(permission);
    permissionsByRole.set(row.roleId, keys);
  }

  return roles.map((row) => toRole(row, permissionsByRole.get(row.id) ?? []));
}

export async function findRoleById(
  db: DatabaseExecutor,
  roleId: string,
): Promise<Role | undefined> {
  const [row] = await db.select().from(authRoles).where(eq(authRoles.id, roleId)).limit(1);
  if (!row) return undefined;
  const permissions = await permissionsForRoles(db, [roleId]);
  return toRole(row, permissions.get(roleId) ?? []);
}

export async function findRoleByName(
  db: DatabaseExecutor,
  name: string,
): Promise<Role | undefined> {
  const [row] = await db.select().from(authRoles).where(eq(authRoles.name, name)).limit(1);
  if (!row) return undefined;
  const permissions = await permissionsForRoles(db, [row.id]);
  return toRole(row, permissions.get(row.id) ?? []);
}

export async function findRolesByIds(
  db: DatabaseExecutor,
  roleIds: readonly string[],
): Promise<Role[]> {
  const uniqueIds = [...new Set(roleIds)];
  if (uniqueIds.length === 0) return [];

  const rows = await db.select().from(authRoles).where(inArray(authRoles.id, uniqueIds));
  if (rows.length !== uniqueIds.length) {
    throw new NotFoundError('One or more roles do not exist.');
  }

  const permissions = await permissionsForRoles(db, uniqueIds);
  return rows.map((row) => toRole(row, permissions.get(row.id) ?? []));
}

export async function listUsers(db: DatabaseExecutor): Promise<AuthUser[]> {
  const [users, links, roles] = await Promise.all([
    db.select().from(authUsers).orderBy(authUsers.email),
    db.select({ userId: authUserRoles.userId, roleId: authUserRoles.roleId }).from(authUserRoles),
    listRoles(db),
  ]);

  const rolesById = new Map(roles.map((role) => [role.id, role]));
  const rolesByUser = new Map<string, Role[]>();

  for (const link of links) {
    const role = rolesById.get(link.roleId);
    if (!role) continue;
    const assigned = rolesByUser.get(link.userId) ?? [];
    assigned.push(role);
    rolesByUser.set(link.userId, assigned);
  }

  return users.map((row: UserRow) => toAuthUser(row, rolesByUser.get(row.id) ?? []));
}

export async function countUsersWithRole(db: DatabaseExecutor, roleId: string): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(authUserRoles)
    .where(eq(authUserRoles.roleId, roleId));
  return row?.value ?? 0;
}
