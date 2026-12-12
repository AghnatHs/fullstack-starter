import { describe, expect, test } from 'bun:test';
import { DomainError } from '../../../lib/errors';
import { AuthUser } from './auth-user';
import { Role } from './role';

const createdAt = new Date('2026-01-01T00:00:00Z');
const updatedAt = new Date('2026-01-01T00:00:00Z');

function role(
  name: string,
  permissions: Parameters<typeof Role.fromPersistence>[0]['permissions'],
) {
  return Role.fromPersistence({
    id: crypto.randomUUID(),
    name,
    description: null,
    isSystem: false,
    permissions,
    createdAt,
    updatedAt,
  });
}

function user(roles: Role[]) {
  return AuthUser.fromPersistence({
    id: crypto.randomUUID(),
    email: 'user@example.com',
    name: 'User',
    passwordHash: 'hash',
    isActive: true,
    roles,
    createdAt,
    updatedAt,
  });
}

describe('Role', () => {
  test('rejects an invalid role name', () => {
    expect(() => Role.create({ name: 'Admin Role' })).toThrow(DomainError);
    expect(() => Role.create({ name: '1admin' })).toThrow(DomainError);
  });

  test('deduplicates and sorts permissions', () => {
    const current = role('editor', ['auth.users.read', 'auth.roles.read', 'auth.users.read']);
    expect(current.permissions).toEqual(['auth.roles.read', 'auth.users.read']);
  });

  test('a system role cannot be renamed or deleted', () => {
    const admin = Role.fromPersistence({
      id: crypto.randomUUID(),
      name: 'admin',
      description: null,
      isSystem: true,
      permissions: [],
      createdAt,
      updatedAt,
    });
    expect(() => admin.rename('owner')).toThrow(DomainError);
    expect(() => admin.assertCanDelete()).toThrow(DomainError);
  });

  test('a custom role can be renamed, described, and deleted', () => {
    const editor = role('editor', []);
    editor.rename('publisher');
    editor.changeDescription('Publishes content.');
    editor.assertCanDelete();
    expect(editor.name).toBe('publisher');
    expect(editor.description).toBe('Publishes content.');
  });
});

describe('AuthUser', () => {
  test('collects permissions from every role', () => {
    const current = user([
      role('reader', ['auth.roles.read']),
      role('writer', ['auth.users.read', 'auth.roles.read']),
    ]);
    expect(current.permissions).toEqual(['auth.roles.read', 'auth.users.read']);
    expect(current.hasPermission('auth.users.read')).toBe(true);
    expect(current.hasPermission('auth.users.manage')).toBe(false);
  });

  test('expresses the active state for the HTTP layer', () => {
    const inactive = AuthUser.fromPersistence({
      id: crypto.randomUUID(),
      email: 'user@example.com',
      name: 'User',
      passwordHash: 'hash',
      isActive: false,
      roles: [],
      createdAt,
      updatedAt,
    });
    expect(inactive.isActive).toBe(false);
  });
});
