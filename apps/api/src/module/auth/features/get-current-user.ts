import type { DatabaseExecutor } from '@starter/db';
import type { AuthenticatedUser } from '@starter/shared/auth';
import { AppError } from '../../../lib/errors';
import { findUserById } from '../auth.queries';
import { toAuthenticatedUser } from '../domain/auth.mapper';

export async function getCurrentUser(
  db: DatabaseExecutor,
  userId: string,
): Promise<AuthenticatedUser> {
  const user = await findUserById(db, userId);
  if (!user) throw new AppError(401, 'Authentication required.');
  return toAuthenticatedUser(user);
}
