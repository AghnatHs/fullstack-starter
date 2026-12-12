import { and, authRefreshTokens, eq, isNull } from '@starter/db';
import type { DatabaseExecutor } from '@starter/db';
import { hashRefreshToken } from '../token';

export async function logout(db: DatabaseExecutor, token: string): Promise<void> {
  await db
    .update(authRefreshTokens)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(authRefreshTokens.tokenHash, hashRefreshToken(token)),
        isNull(authRefreshTokens.revokedAt),
      ),
    );
}
