import type { DatabaseExecutor } from '@starter/db';
import type { Role } from '@starter/shared/auth';
import { listRoles as loadRoles } from '../auth.queries';
import { toRoleResponse } from '../domain/auth.mapper';

export async function listRoles(db: DatabaseExecutor): Promise<Role[]> {
  return (await loadRoles(db)).map(toRoleResponse);
}
