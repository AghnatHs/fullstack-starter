import type { PermissionKey } from '@starter/shared/auth';
import type { Role } from './role';

export type AuthUserState = {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly passwordHash: string;
  readonly isActive: boolean;
  readonly roles: readonly Role[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

export class AuthUser {
  private constructor(private readonly state: AuthUserState) {}

  static fromPersistence(state: AuthUserState): AuthUser {
    return new AuthUser(state);
  }

  get id(): string {
    return this.state.id;
  }

  get email(): string {
    return this.state.email;
  }

  get name(): string {
    return this.state.name;
  }

  get passwordHash(): string {
    return this.state.passwordHash;
  }

  get isActive(): boolean {
    return this.state.isActive;
  }

  get roles(): readonly Role[] {
    return this.state.roles;
  }

  get roleIds(): string[] {
    return this.state.roles.map((role) => role.id);
  }

  get permissions(): PermissionKey[] {
    const permissions = new Set<PermissionKey>();
    for (const role of this.state.roles) {
      for (const permission of role.permissions) permissions.add(permission);
    }
    return [...permissions].sort();
  }

  get createdAt(): Date {
    return this.state.createdAt;
  }

  get updatedAt(): Date {
    return this.state.updatedAt;
  }

  hasPermission(permission: PermissionKey): boolean {
    return this.state.roles.some((role) => role.hasPermission(permission));
  }

  withRoles(roles: readonly Role[]): AuthUser {
    return new AuthUser({ ...this.state, roles, updatedAt: new Date() });
  }
}
