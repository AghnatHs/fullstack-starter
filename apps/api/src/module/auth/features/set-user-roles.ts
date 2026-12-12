import { authUserRoles, authUsers, eq, withTransaction } from '@starter/db';
import type { Database } from '@starter/db';
import type { SetUserRolesInput, UserSummary } from '@starter/shared/auth';
import { NotFoundError } from '../../../lib/errors';
import { countUsersWithRole, findRoleByName, findRolesByIds, findUserById } from '../auth.queries';
import { toUserSummary } from '../domain/auth.mapper';
import { assertAdminRoleRetained } from '../domain/auth.domain-service';

export async function setUserRoles(
  db: Database,
  userId: string,
  input: SetUserRolesInput,
): Promise<UserSummary> {
  return withTransaction(db, async (tx) => {
    const user = await findUserById(tx, userId);
    if (!user) throw new NotFoundError('User not found.');

    const roles = await findRolesByIds(tx, input.roleIds);
    const admin = await findRoleByName(tx, 'admin');

    if (admin) {
      const adminUserCount = await countUsersWithRole(tx, admin.id);
      assertAdminRoleRetained({
        currentRoleIds: user.roleIds,
        nextRoleIds: input.roleIds,
        adminRoleId: admin.id,
        adminUserCount,
      });
    }

    await tx.delete(authUserRoles).where(eq(authUserRoles.userId, user.id));
    if (roles.length > 0) {
      await tx.insert(authUserRoles).values(
        roles.map((role) => ({
          userId: user.id,
          roleId: role.id,
        })),
      );
    }

    const updated = user.withRoles(roles);
    await tx
      .update(authUsers)
      .set({ updatedAt: updated.updatedAt })
      .where(eq(authUsers.id, user.id));

    return toUserSummary(updated);
  });
}
