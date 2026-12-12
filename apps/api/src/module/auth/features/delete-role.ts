import { authRoles, eq } from '@starter/db';
import type { DatabaseExecutor } from '@starter/db';
import { NotFoundError } from '../../../lib/errors';
import { findRoleById } from '../auth.queries';

export async function deleteRole(db: DatabaseExecutor, roleId: string): Promise<void> {
  const role = await findRoleById(db, roleId);
  if (!role) throw new NotFoundError('Role not found.');
  role.assertCanDelete();
  await db.delete(authRoles).where(eq(authRoles.id, role.id));
}
