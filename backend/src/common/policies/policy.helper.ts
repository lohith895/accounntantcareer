import { NotFoundException } from '@nestjs/common';
import { AuthenticatedUser, Role } from '../constants/roles';

/**
 * Rule 1: Every endpoint enforces role guard + object-level policy check.
 * Object check failure -> 404 (prevents existence leakage across tenants/users).
 */
export function assertObjectAccess(
  condition: boolean,
  resourceName = 'Resource',
): void {
  if (!condition) {
    throw new NotFoundException({
      code: 'NOT_FOUND',
      message: `${resourceName} not found`,
    });
  }
}

export function isOwnerOrAdmin(
  user: AuthenticatedUser,
  ownerId: string,
  requiredAdminPermission?: string,
): boolean {
  if (user.role === Role.ADMIN) {
    if (!requiredAdminPermission) return true;
    return (
      user.permissions.includes('*') ||
      user.permissions.includes(requiredAdminPermission)
    );
  }
  return user.userId === ownerId || user.associatedId === ownerId;
}
