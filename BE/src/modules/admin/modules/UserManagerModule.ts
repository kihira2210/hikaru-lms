import { SystemRepository } from '../repositories/SystemRepository';
import { SYSTEM_ROLES, SystemRole, USER_STATUSES, UserListFilter, UserStatus } from '../admin.types';
import { HttpError, paginated } from '../../../utils/http.util';

/**
 * Business logic for the administrative user directory: listing, locking and role assignment.
 * Every mutation is audited in SystemLog and guarded against self-lockout.
 */
export class UserManagerModule {
  private systemRepository = new SystemRepository();

  /**
   * Returns a paginated, filtered user list.
   * @param filter - Keyword, role, status and pagination window.
   * @param page - 1-based page number (for metadata).
   * @returns User rows and pagination metadata.
   */
  async getUsers(filter: UserListFilter, page: number) {
    const { items, total } = await this.systemRepository.findUsers(filter);
    return paginated(items, total, page, filter.take);
  }

  /**
   * Locks or unlocks an account; locking also revokes all refresh tokens.
   * @param adminId - Acting administrator ID.
   * @param targetId - Target user ID.
   * @param status - New status (`ACTIVE` | `LOCKED`).
   * @param ipAddress - Client IP for the audit log.
   * @returns The updated user.
   */
  async updateUserStatus(adminId: string, targetId: string, status: unknown, ipAddress?: string) {
    if (!USER_STATUSES.includes(status as UserStatus)) {
      throw HttpError.badRequest(`"status" must be one of ${USER_STATUSES.join(', ')}.`);
    }
    if (adminId === targetId) throw HttpError.badRequest('You cannot change the status of your own account.');

    const user = await this.systemRepository.findUserById(targetId);
    if (!user) throw HttpError.notFound('User not found.');

    const updated = await this.systemRepository.updateUserStatus(targetId, status as string, status === 'LOCKED');
    await this.systemRepository.createSystemLog({
      actorId: adminId,
      action: 'USER_STATUS_UPDATE',
      targetEntity: `User:${targetId}`,
      oldValue: user.status,
      newValue: status as string,
      ipAddress,
    });
    return updated;
  }

  /**
   * Assigns a new system role to a user.
   * @param adminId - Acting administrator ID.
   * @param targetId - Target user ID.
   * @param role - New system role.
   * @param ipAddress - Client IP for the audit log.
   * @returns The updated user.
   */
  async updateUserRole(adminId: string, targetId: string, role: unknown, ipAddress?: string) {
    if (!SYSTEM_ROLES.includes(role as SystemRole)) {
      throw HttpError.badRequest(`"role" must be one of ${SYSTEM_ROLES.join(', ')}.`);
    }
    if (adminId === targetId) throw HttpError.badRequest('You cannot change your own role.');

    const user = await this.systemRepository.findUserById(targetId);
    if (!user) throw HttpError.notFound('User not found.');

    const updated = await this.systemRepository.updateUserRole(targetId, role as string);
    await this.systemRepository.createSystemLog({
      actorId: adminId,
      action: 'USER_ROLE_UPDATE',
      targetEntity: `User:${targetId}`,
      oldValue: user.role,
      newValue: role as string,
      ipAddress,
    });
    return updated;
  }
}
