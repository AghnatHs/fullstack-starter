import { authRolePermissions, authRoles, withTransaction } from '@starter/db';
import type { Database } from '@starter/db';
import type { CreateRoleInput, Role as RoleDto } from '@starter/shared/auth';
import { ConflictError } from '../../../lib/errors';
import { toRole, toRoleResponse } from '../domain/auth.mapper';
import { Role } from '../domain/role';

export async function createRole(db: Database, input: CreateRoleInput): Promise<RoleDto> {
  const role = Role.create({
    name: input.name,
    description: input.description ?? null,
    permissions: input.permissions,
  });

  return withTransaction(db, async (tx) => {
    const [row] = await tx
      .insert(authRoles)
      .values({
        id: role.id,
        name: role.name,
        description: role.description,
        isSystem: false,
        createdAt: role.createdAt,
        updatedAt: role.updatedAt,
      })
      .onConflictDoNothing({ target: authRoles.name })
      .returning();

    if (!row) throw new ConflictError(`Role "${role.name}" already exists.`);

    if (role.permissions.length > 0) {
      await tx.insert(authRolePermissions).values(
        role.permissions.map((permissionKey) => ({
          roleId: row.id,
          permissionKey,
        })),
      );
    }

    return toRoleResponse(toRole(row, role.permissions));
  });
}
