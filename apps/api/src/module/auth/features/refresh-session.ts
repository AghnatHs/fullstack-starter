import { and, authRefreshTokens, eq, gt, isNull, withTransaction } from '@starter/db';
import type { Database } from '@starter/db';
import type { AuthSession } from '@starter/shared/auth';
import { AppError } from '../../../lib/errors';
import { findUserById } from '../auth.queries';
import { issueSession } from '../session';
import { createRefreshToken, hashRefreshToken } from '../token';

export async function refreshSession(
  db: Database,
  key: Uint8Array,
  token: string,
): Promise<AuthSession> {
  const tokenHash = hashRefreshToken(token);

  return withTransaction(db, async (tx) => {
    const [revoked] = await tx
      .update(authRefreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(authRefreshTokens.tokenHash, tokenHash),
          isNull(authRefreshTokens.revokedAt),
          gt(authRefreshTokens.expiresAt, new Date()),
        ),
      )
      .returning({ userId: authRefreshTokens.userId });

    if (!revoked) throw new AppError(401, 'The refresh token is invalid or expired.');

    const user = await findUserById(tx, revoked.userId);
    if (!user) throw new AppError(401, 'The refresh token is invalid or expired.');
    if (!user.isActive) throw new AppError(403, 'This account is disabled.');

    const refresh = createRefreshToken();
    await tx.insert(authRefreshTokens).values({
      userId: user.id,
      tokenHash: refresh.hash,
      expiresAt: refresh.expiresAt,
    });

    return issueSession(user, key, refresh);
  });
}
