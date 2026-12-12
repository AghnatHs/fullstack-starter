import type { PermissionKey } from '@starter/shared/auth';
import { DomainError } from '../../../lib/errors';

export type RoleState = {
  readonly id: string;
  name: string;
  description: string | null;
  readonly isSystem: boolean;
  permissions: PermissionKey[];
  readonly createdAt: Date;
  updatedAt: Date;
};

const ROLE_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

function validateName(name: string): void {
  if (name.length < 2 || name.length > 50 || !ROLE_NAME.test(name)) {
    throw new DomainError('Role: Use 2 to 50 lowercase letters, digits, and hyphens.');
  }
}

function sortedPermissions(keys: readonly PermissionKey[]): PermissionKey[] {
  return [...new Set(keys)].sort();
}

export class Role {
  private constructor(private readonly state: RoleState) {}

  static fromPersistence(state: RoleState): Role {
    return new Role({ ...state, permissions: sortedPermissions(state.permissions) });
  }

  static create(input: {
    name: string;
    description?: string | null;
    permissions?: readonly PermissionKey[];
  }): Role {
    validateName(input.name);
    const now = new Date();
    return new Role({
      id: crypto.randomUUID(),
      name: input.name,
      description: input.description ?? null,
      isSystem: false,
      permissions: sortedPermissions(input.permissions ?? []),
      createdAt: now,
      updatedAt: now,
    });
  }

  get id(): string {
    return this.state.id;
  }

  get name(): string {
    return this.state.name;
  }

  get description(): string | null {
    return this.state.description;
  }

  get isSystem(): boolean {
    return this.state.isSystem;
  }

  get permissions(): readonly PermissionKey[] {
    return this.state.permissions;
  }

  get createdAt(): Date {
    return this.state.createdAt;
  }

  get updatedAt(): Date {
    return this.state.updatedAt;
  }

  hasPermission(permission: PermissionKey): boolean {
    return this.state.permissions.includes(permission);
  }

  rename(name: string): void {
    if (this.state.isSystem) {
      throw new DomainError(`Role: The system role "${this.name}" cannot be renamed.`);
    }
    validateName(name);
    if (name === this.state.name) return;
    this.state.name = name;
    this.state.updatedAt = new Date();
  }

  changeDescription(description: string | null): void {
    if (description === this.state.description) return;
    this.state.description = description;
    this.state.updatedAt = new Date();
  }

  replacePermissions(permissions: readonly PermissionKey[]): void {
    this.state.permissions = sortedPermissions(permissions);
    this.state.updatedAt = new Date();
  }

  assertCanDelete(): void {
    if (this.state.isSystem) {
      throw new DomainError(`Role: The system role "${this.name}" cannot be deleted.`);
    }
  }
}
