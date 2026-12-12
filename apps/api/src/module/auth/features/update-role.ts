import { authRoles, eq, withTransaction } from '@starter/db';
import type { Database } from '@starter/db';
import type { Role as RoleDto, UpdateRoleInput } from '@starter/shared/auth';
import { ConflictError, NotFoundError } from '../../../lib/errors';
import { isUniqueViolation } from '../../../lib/db-errors';
import { findRoleById } from '../auth.queries';
import { toRole, toRoleResponse } from '../domain/auth.mapper';

export async function updateRole(
  db: Database,
  roleId: string,
  input: UpdateRoleInput,
): Promise<RoleDto> {
  return withTransaction(db, async (tx) => {
    const role = await findRoleById(tx, roleId);
    if (!role) throw new NotFoundError('Role not found.');

    if (input.name !== undefined) role.rename(input.name);
    if (input.description !== undefined) role.changeDescription(input.description);

    try {
      const [row] = await tx
        .update(authRoles)
        .set({
          name: role.name,
          description: role.description,
          updatedAt: role.updatedAt,
        })
        .where(eq(authRoles.id, role.id))
        .returning();

      if (!row) throw new NotFoundError('Role not found.');
      return toRoleResponse(toRole(row, role.permissions));
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError(`Role "${role.name}" already exists.`);
      }
      throw error;
    }
  });
}
