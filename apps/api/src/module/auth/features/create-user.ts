import { authUserRoles, authUsers, withTransaction } from '@starter/db';
import type { Database } from '@starter/db';
import type { CreateUserInput, UserSummary } from '@starter/shared/auth';
import { ConflictError } from '../../../lib/errors';
import { findRoleByName, findRolesByIds } from '../auth.queries';
import { toAuthUser, toUserSummary } from '../domain/auth.mapper';

export async function createUser(db: Database, input: CreateUserInput): Promise<UserSummary> {
  const passwordHash = await Bun.password.hash(input.password, { algorithm: 'argon2id' });

  return withTransaction(db, async (tx) => {
    let roles = await findRolesByIds(tx, input.roleIds);
    if (roles.length === 0) {
      const member = await findRoleByName(tx, 'member');
      if (!member) throw new Error('The default member role is missing. Run bun run db:seed.');
      roles = [member];
    }

    const [row] = await tx
      .insert(authUsers)
      .values({
        email: input.email,
        name: input.name,
        passwordHash,
      })
      .onConflictDoNothing({ target: authUsers.email })
      .returning();

    if (!row) throw new ConflictError('A user with this email already exists.');

    if (roles.length > 0) {
      await tx.insert(authUserRoles).values(
        roles.map((role) => ({
          userId: row.id,
          roleId: role.id,
        })),
      );
    }

    return toUserSummary(toAuthUser(row, roles));
  });
}
