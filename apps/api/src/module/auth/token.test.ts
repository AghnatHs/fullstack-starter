import { describe, expect, test } from 'bun:test';
import { decodeJwt } from 'jose';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  createRefreshToken,
  hashRefreshToken,
  signAccessToken,
  tokenKey,
  verifyAccessToken,
} from './token';

const secret = 'test-secret-that-is-longer-than-32-characters';

describe('access tokens', () => {
  test('sign and verify a subject with a 15 minute lifetime', async () => {
    const userId = crypto.randomUUID();
    const access = await signAccessToken(tokenKey(secret), userId);
    expect(await verifyAccessToken(tokenKey(secret), access.token)).toBe(userId);

    const claims = decodeJwt(access.token);
    expect(claims.sub).toBe(userId);
    expect(Number(claims.exp) - Number(claims.iat)).toBe(ACCESS_TOKEN_TTL_SECONDS);
    expect(access.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  test('reject a token signed with another key', async () => {
    const access = await signAccessToken(tokenKey(secret), crypto.randomUUID());
    await expect(
      verifyAccessToken(tokenKey('another-secret-that-is-longer-than-32-chars'), access.token),
    ).rejects.toThrow();
  });
});

describe('refresh tokens', () => {
  test('create a unique opaque token with a 7 day lifetime', () => {
    const first = createRefreshToken();
    const second = createRefreshToken();
    expect(first.token).not.toBe(second.token);
    expect(first.hash).not.toBe(first.token);
    expect(first.hash).toBe(hashRefreshToken(first.token));
    expect(first.expiresAt.getTime() - Date.now()).toBeLessThanOrEqual(
      REFRESH_TOKEN_TTL_SECONDS * 1000,
    );
    expect(first.expiresAt.getTime() - Date.now()).toBeGreaterThan(
      (REFRESH_TOKEN_TTL_SECONDS - 5) * 1000,
    );
  });
});
