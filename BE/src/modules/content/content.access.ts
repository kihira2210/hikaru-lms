import { HttpError } from '../../utils/http.util';

/**
 * System roles allowed to author quizzes and learning materials.
 * STUDENT is included so learners can build personal study sets; update/delete
 * rights are still restricted to the owner (or a system admin) by `assertOwnerOrAdmin`.
 */
const CONTENT_CREATOR_ROLES = ['STUDENT', 'TEACHER', 'ORG_ADMIN', 'SYS_ADMIN'];

/**
 * Checks whether a system role is the platform administrator.
 * @param role - System role from the JWT.
 */
export function isSystemAdmin(role: string): boolean {
  return role === 'SYS_ADMIN';
}

/**
 * Checks whether a system role may author assessment content.
 * @param role - System role from the JWT.
 */
export function isContentCreator(role: string): boolean {
  return CONTENT_CREATOR_ROLES.includes(role);
}

/**
 * Checks whether the caller owns the resource or is a system admin.
 * @param creatorId - Creator ID stored on the resource.
 * @param userId - Authenticated user ID.
 * @param role - System role from the JWT.
 */
export function isOwnerOrAdmin(creatorId: string, userId: string, role: string): boolean {
  return creatorId === userId || isSystemAdmin(role);
}

/**
 * Throws 403 unless the caller owns the resource or is a system admin.
 * @param creatorId - Creator ID stored on the resource.
 * @param userId - Authenticated user ID.
 * @param role - System role from the JWT.
 */
export function assertOwnerOrAdmin(creatorId: string, userId: string, role: string): void {
  if (!isOwnerOrAdmin(creatorId, userId, role)) {
    throw HttpError.forbidden('Only the owner or a system admin can modify this content.');
  }
}

/**
 * Throws 403 when a private resource is requested by someone other than its owner or an admin.
 * @param resource - Resource visibility and owner.
 * @param userId - Authenticated user ID.
 * @param role - System role from the JWT.
 */
export function assertCanView(resource: { isPublic: boolean; creatorId: string }, userId: string, role: string): void {
  if (!resource.isPublic && !isOwnerOrAdmin(resource.creatorId, userId, role)) {
    throw HttpError.forbidden('This content is private.');
  }
}

/**
 * Throws 400 when a required string field is missing or blank.
 * @param value - Raw field value.
 * @param field - Field name used in the error message.
 * @returns The trimmed value.
 */
export function requireText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw HttpError.badRequest(`"${field}" is required.`);
  }
  return value.trim();
}
