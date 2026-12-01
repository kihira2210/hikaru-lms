import { HttpError } from '../../utils/http.util';
import { RolePermissionModule, isCourseManagerRole } from '../organization/modules/RolePermissionModule';

/**
 * System roles allowed to author quizzes and learning materials.
 * STUDENT is included so learners can build personal study sets; update/delete
 * rights are still restricted by `assertCanModifyContent` (course manager, personal-content creator or system admin).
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
 * Checks whether the caller may edit/delete a content item.
 * - Course content (`courseId` set): only a system admin or a *current* Owner/Co-Instructor of that
 *   course. A former creator demoted to Student (or who left the course) loses edit rights.
 * - Personal content (no `courseId`): its creator or a system admin.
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
  if (isSystemAdmin(role)) return true;
  // 1. Course-bound content follows the caller's current course role, not authorship
  if (content.courseId) return permissionModule.canManageCourse(userId, content.courseId, role);
  // 2. Personal content belongs to its creator
  return content.creatorId === userId;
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

/**
 * Throws 403 unless the caller may view a content item: it is public, they created it, they are a
 * system admin, or they belong to (own, co-teach or study in) the course the item is attached to.
 * @param resource - Visibility, creator and optional course binding.
 * @param userId - Authenticated user ID.
 * @param role - System role from the JWT.
 */
export async function assertCanViewContent(
  resource: { isPublic: boolean; creatorId: string; courseId?: string | null },
  userId: string,
  role: string,
): Promise<void> {
  if (resource.isPublic || isOwnerOrAdmin(resource.creatorId, userId, role)) return;
  if (resource.courseId && (await permissionModule.getCourseRole(userId, resource.courseId, role))) return;
  throw HttpError.forbidden('This content is private.');
}

/** Catalog visibility scope of a viewer (resolved once per listing request). */
export interface ViewerScope {
  userId: string;
  isAdmin: boolean;
  /** Courses whose private content the viewer may see (owned or ACTIVE membership). */
  visibleCourseIds: string[];
  /** Courses whose content the viewer may edit/delete (Owner / Co-Instructor). */
  managedCourseIds: Set<string>;
}

/**
 * Resolves the catalog scope of a viewer with two bulk queries.
 * @param userId - Authenticated user ID.
 * @param role - System role from the JWT.
 */
export async function resolveViewerScope(userId: string, role: string): Promise<ViewerScope> {
  const { visible, managed } = await permissionModule.getCourseAccessSets(userId);
  return { userId, isAdmin: isSystemAdmin(role), visibleCourseIds: [...visible], managedCourseIds: managed };
}

/**
 * Computes the `canEdit` flag of a catalog row from a resolved scope (no queries).
 * Mirrors `canModifyContent`: course rows need a current manager role, personal rows the creator.
 * @param row - Content creator and course binding.
 * @param scope - Viewer scope.
 */
export function canEditInScope(row: { creatorId: string; courseId: string | null }, scope: ViewerScope): boolean {
  if (scope.isAdmin) return true;
  return row.courseId ? scope.managedCourseIds.has(row.courseId) : row.creatorId === scope.userId;
}

/**
 * Visibility of newly created content: private unless the client explicitly opts in.
 * Course content therefore defaults to "Course Only" and personal content to "Private".
 * @param isPublic - Raw `isPublic` value from the request body.
 * @returns The value to persist.
 */
export function resolveCreateVisibility(isPublic: unknown): boolean {
  return isPublic === true;
}

/**
 * Builds the optional `isPublic` column update (omitted values keep the stored visibility).
 * @param isPublic - Raw `isPublic` value from the request body.
 */
export function visibilityUpdate(isPublic: unknown): { isPublic?: boolean } {
  return typeof isPublic === 'boolean' ? { isPublic } : {};
}

/**
 * Throws 400 unless an external resource link is empty or an absolute http(s) URL.
 * @param url - Raw `fileUrl` value.
 * @returns The trimmed URL ('' when empty).
 */
export function normalizeResourceUrl(url: unknown): string {
  if (url === undefined || url === null) return '';
  if (typeof url !== 'string') throw HttpError.badRequest('"fileUrl" must be a string.');
  const trimmed = url.trim();
  if (trimmed && !/^https?:\/\/\S+$/i.test(trimmed)) {
    throw HttpError.badRequest('"fileUrl" must be a full URL starting with http:// or https://, or left empty.');
  }
  return trimmed;
}
