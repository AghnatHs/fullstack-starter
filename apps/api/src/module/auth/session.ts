import type { AuthSession } from '@starter/shared/auth';
import { toAuthenticatedUser } from './domain/auth.mapper';
import type { AuthUser } from './domain/auth-user';
import { type RefreshToken, signAccessToken } from './token';

export async function issueSession(
  user: AuthUser,
  key: Uint8Array,
  refresh: RefreshToken,
): Promise<AuthSession> {
  const access = await signAccessToken(key, user.id);
  return {
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt.toISOString(),
    refreshToken: refresh.token,
    refreshTokenExpiresAt: refresh.expiresAt.toISOString(),
    user: toAuthenticatedUser(user),
  };
}
