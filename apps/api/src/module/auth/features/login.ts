import { authRefreshTokens } from '@starter/db';
import type { Database } from '@starter/db';
import type { AuthSession, LoginInput } from '@starter/shared/auth';
import { AppError } from '../../../lib/errors';
import { findUserByEmail } from '../auth.queries';
import { issueSession } from '../session';
import { createRefreshToken } from '../token';

export async function login(
  db: Database,
  key: Uint8Array,
  input: LoginInput,
): Promise<AuthSession> {
  const user = await findUserByEmail(db, input.email);
  if (!user) throw new AppError(401, 'Email or password is incorrect.');

  const passwordMatches = await Bun.password.verify(input.password, user.passwordHash);
  if (!passwordMatches) throw new AppError(401, 'Email or password is incorrect.');
  if (!user.isActive) throw new AppError(403, 'This account is disabled.');

  const refresh = createRefreshToken();
  await db.insert(authRefreshTokens).values({
    userId: user.id,
    tokenHash: refresh.hash,
    expiresAt: refresh.expiresAt,
  });

  return issueSession(user, key, refresh);
}
