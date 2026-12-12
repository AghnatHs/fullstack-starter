import { DomainError } from '../../../lib/errors';

export function assertAdminRoleRetained(input: {
  readonly currentRoleIds: readonly string[];
  readonly nextRoleIds: readonly string[];
  readonly adminRoleId: string;
  readonly adminUserCount: number;
}): void {
  const removesAdmin =
    input.currentRoleIds.includes(input.adminRoleId) &&
    !input.nextRoleIds.includes(input.adminRoleId);

  if (removesAdmin && input.adminUserCount <= 1) {
    throw new DomainError('User: The last admin cannot lose the admin role.');
  }
}
