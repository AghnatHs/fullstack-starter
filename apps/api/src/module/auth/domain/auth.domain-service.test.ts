import { describe, expect, test } from 'bun:test';
import { DomainError } from '../../../lib/errors';
import { assertAdminRoleRetained } from './auth.domain-service';

describe('assertAdminRoleRetained', () => {
  test('blocks removing the admin role from the last admin', () => {
    expect(() =>
      assertAdminRoleRetained({
        currentRoleIds: ['admin', 'member'],
        nextRoleIds: ['member'],
        adminRoleId: 'admin',
        adminUserCount: 1,
      }),
    ).toThrow(DomainError);
  });

  test('allows the last admin to keep the role', () => {
    expect(() =>
      assertAdminRoleRetained({
        currentRoleIds: ['admin'],
        nextRoleIds: ['admin', 'member'],
        adminRoleId: 'admin',
        adminUserCount: 1,
      }),
    ).not.toThrow();
  });

  test('allows removing admin when another admin remains', () => {
    expect(() =>
      assertAdminRoleRetained({
        currentRoleIds: ['admin'],
        nextRoleIds: ['member'],
        adminRoleId: 'admin',
        adminUserCount: 2,
      }),
    ).not.toThrow();
  });

  test('does not block a user who is not an admin', () => {
    expect(() =>
      assertAdminRoleRetained({
        currentRoleIds: ['member'],
        nextRoleIds: [],
        adminRoleId: 'admin',
        adminUserCount: 1,
      }),
    ).not.toThrow();
  });
});
