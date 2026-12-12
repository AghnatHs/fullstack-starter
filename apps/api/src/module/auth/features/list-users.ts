import type { DatabaseExecutor } from '@starter/db';
import type { UserSummary } from '@starter/shared/auth';
import { listUsers as loadUsers } from '../auth.queries';
import { toUserSummary } from '../domain/auth.mapper';

export async function listUsers(db: DatabaseExecutor): Promise<UserSummary[]> {
  return (await loadUsers(db)).map(toUserSummary);
}
