import { PERMISSIONS, type Permission } from '@starter/shared/auth';

export function listPermissions(): readonly Permission[] {
  return PERMISSIONS;
}
