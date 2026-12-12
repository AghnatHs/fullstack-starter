import type {
  AuthenticatedUser,
  PermissionKey,
  Role as RoleDto,
  RoleSummary,
  UserSummary,
} from '@starter/shared/auth';
import { AuthUser } from './auth-user';
import { Role } from './role';

export type UserRow = {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly passwordHash: string;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

export type RoleRow = {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly isSystem: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

export function toRole(row: RoleRow, permissions: readonly PermissionKey[]): Role {
  return Role.fromPersistence({ ...row, permissions: [...permissions] });
}

export function toAuthUser(row: UserRow, roles: readonly Role[]): AuthUser {
  return AuthUser.fromPersistence({ ...row, roles });
}

export function toRoleSummary(role: Role): RoleSummary {
  return {
    id: role.id,
    name: role.name,
    description: role.description,
    isSystem: role.isSystem,
  };
}

export function toRoleResponse(role: Role): RoleDto {
  return {
    ...toRoleSummary(role),
    permissions: [...role.permissions],
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

export function toUserSummary(user: AuthUser): UserSummary {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isActive: user.isActive,
    roles: user.roles.map(toRoleSummary),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function toAuthenticatedUser(user: AuthUser): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isActive: user.isActive,
    roles: user.roles.map(toRoleResponse),
    permissions: user.permissions,
  };
}
