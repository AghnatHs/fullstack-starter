import { authRolePermissions, authRoles, eq, withTransaction } from '@starter/db';
import type { Database } from '@starter/db';
import type { Role as RoleDto, SetRolePermissionsInput } from '@starter/shared/auth';
import { NotFoundError } from '../../../lib/errors';
import { findRoleById } from '../auth.queries';
import { toRoleResponse } from '../domain/auth.mapper';

export async function setRolePermissions(
  db: Database,
  roleId: string,
  input: SetRolePermissionsInput,
): Promise<RoleDto> {
  return withTransaction(db, async (tx) => {
    const role = await findRoleById(tx, roleId);
    if (!role) throw new NotFoundError('Role not found.');

    role.replacePermissions(input.permissions);

    await tx.delete(authRolePermissions).where(eq(authRolePermissions.roleId, role.id));
    if (role.permissions.length > 0) {
      await tx.insert(authRolePermissions).values(
        role.permissions.map((permissionKey) => ({
          roleId: role.id,
          permissionKey,
        })),
      );
    }
    await tx.update(authRoles).set({ updatedAt: role.updatedAt }).where(eq(authRoles.id, role.id));

    return toRoleResponse(role);
  });
}
