import { describe, expect, test } from 'bun:test';
import { ErrorResponseSchema } from '@starter/shared/http';
import { createTestApp } from './test-app';

describe('auth HTTP boundary', () => {
  test('rejects a protected route without an access token', async () => {
    const response = await createTestApp().request('/api/auth/me');
    expect(response.status).toBe(401);
    expect(ErrorResponseSchema.parse(await response.json())).toEqual({
      success: false,
      statusCode: 401,
      message: 'Authentication required.',
    });
  });

  test('rejects a malformed authorization header', async () => {
    const response = await createTestApp().request('/api/auth/roles', {
      headers: { Authorization: 'Basic abc' },
    });
    expect(response.status).toBe(401);
    expect(ErrorResponseSchema.parse(await response.json()).message).toBe(
      'Authentication required.',
    );
  });

  test('rejects refresh without a token or cookie', async () => {
    const response = await createTestApp().request('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(response.status).toBe(401);
    expect(ErrorResponseSchema.parse(await response.json()).message).toBe(
      'The refresh token is missing.',
    );
  });

  test('validates the login body before it queries the database', async () => {
    const response = await createTestApp().request('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    });
    expect(response.status).toBe(400);
    const body = ErrorResponseSchema.parse(await response.json());
    expect(body.message).toBe('Request validation failed.');
    expect(body.errors?.length).toBeGreaterThan(0);
  });
});
