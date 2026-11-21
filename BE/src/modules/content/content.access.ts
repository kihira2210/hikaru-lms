import { HttpError } from '../../utils/http.util';
import { RolePermissionModule, isCourseManagerRole } from '../organization/modules/RolePermissionModule';

/**
 * System roles allowed to author quizzes and learning materials.
 * STUDENT is included so learners can build personal study sets; update/delete
 * rights are still restricted by `assertCanModifyContent` (creator, course manager or system admin).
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

/** Shared permission checker used to resolve contextual course roles. */
const permissionModule = new RolePermissionModule();

/**
 * Throws unless the caller may attach or manage content inside a course.
 * Personal content (no `courseId`) is always allowed.
 * @param userId - Authenticated user ID.
 * @param role - System role from the JWT.
 * @param courseId - Target course ID, or null/undefined for personal content.
 * @throws HttpError(404) when the course does not exist, HttpError(403) when the caller is not an Owner/Co-Instructor.
 */
export async function assertCanManageCourseContent(
  userId: string,
  role: string,
  courseId: string | null | undefined,
): Promise<void> {
  // 1. Personal study material is not bound to any course
  if (courseId === null || courseId === undefined || courseId === '') return;
  // 2. The course must exist and the caller must be its Owner or Co-Instructor
  const { exists, courseRole } = await permissionModule.getCourseAccess(userId, courseId, role);
  if (!exists) throw HttpError.notFound('Course not found.');
  if (!isCourseManagerRole(courseRole)) {
    throw HttpError.forbidden('You do not have permission to manage content in this course');
  }
}

/**
 * Checks whether the caller may edit/delete a content item: its creator, a system admin,
 * or an Owner/Co-Instructor of the course the content belongs to.
 * @param content - Content creator and optional course binding.
 * @param userId - Authenticated user ID.
 * @param role - System role from the JWT.
 * @returns `true` when the caller may modify (and see answer keys of) the content.
 */
export async function canModifyContent(
  content: { creatorId: string; courseId?: string | null },
  userId: string,
  role: string,
): Promise<boolean> {
  // 1. Creators and system admins can always modify their content
  if (isOwnerOrAdmin(content.creatorId, userId, role)) return true;
  // 2. Course managers can modify any content attached to their course
  return !!content.courseId && (await permissionModule.canManageCourse(userId, content.courseId, role));
}

/**
 * Throws 403 unless `canModifyContent` allows the caller to edit/delete the content item.
 * @param content - Content creator and optional course binding.
 * @param userId - Authenticated user ID.
 * @param role - System role from the JWT.
 */
export async function assertCanModifyContent(
  content: { creatorId: string; courseId?: string | null },
  userId: string,
  role: string,
): Promise<void> {
  if (!(await canModifyContent(content, userId, role))) {
    throw HttpError.forbidden('Only the owner, a course instructor or a system admin can modify this content.');
  }
}
