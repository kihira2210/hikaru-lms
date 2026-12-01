/**
 * Client-side permission helpers. These only drive UI visibility; the backend
 * enforces the same rules (defense in depth).
 *
 * The app has two workspaces: `Admin` (platform administrators only) and `User`
 * (everyone else). Inside the User workspace, rights are contextual per course
 * (`myRole`: OWNER / INSTRUCTOR / STUDENT) and per organization (`isOwner`).
 */
import { tokenStorage } from './httpClient';
import type { CourseRole } from './orgApi';

/**
 * Reads the signed-in user's system role from the stored session.
 * @returns The system role (`SYS_ADMIN` when flagged as system admin), or `undefined` without a session.
 */
export function getCurrentUserRole(): string | undefined {
  const user = tokenStorage.getStoredUser();
  return user?.isSystemAdmin ? 'SYS_ADMIN' : user?.role;
}

/**
 * Reads the signed-in user's ID from the stored session.
 * @returns The user ID, or `undefined` without a session.
 */
export function getCurrentUserId(): string | undefined {
  return tokenStorage.getStoredUser()?.id;
}

/**
 * Checks whether a role is the platform administrator (the only role using the Admin workspace).
 * @param role - System role.
 */
export function isPlatformAdmin(role: string | null | undefined): boolean {
  return role?.toUpperCase() === 'SYS_ADMIN';
}

/**
 * Checks whether a course role may add, edit or delete course content.
 * @param myRole - Contextual course role returned by the backend.
 * @returns `true` for course Owners and Co-Instructors.
 */
export function canManageCourse(myRole: CourseRole | string | null | undefined): boolean {
  const role = normalizeCourseRole(myRole);
  return role === 'OWNER' || role === 'INSTRUCTOR';
}

/**
 * Normalizes any course/member role spelling (case-insensitive) to a contextual course role.
 * `TEACHER`, `INSTRUCTOR` and `CO_INSTRUCTOR` all mean Co-Instructor.
 * @param role - Raw role value (`myRole` or `Member.role`).
 * @returns `OWNER`, `INSTRUCTOR`, `STUDENT`, or null when empty/unknown.
 */
export function normalizeCourseRole(role: string | null | undefined): CourseRole | null {
  const upper = role?.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (!upper) return null;
  if (upper === 'OWNER') return 'OWNER';
  if (upper === 'INSTRUCTOR' || upper === 'TEACHER' || upper === 'CO_INSTRUCTOR') return 'INSTRUCTOR';
  if (upper === 'STUDENT') return 'STUDENT';
  return null;
}

/** Visibility label of a content item (Library badge). */
export type VisibilityLabel = 'Public' | 'Course Only' | 'Private';

/**
 * Derives the visibility label: Public, Course Only (private but attached to a course) or Private.
 * @param item - Content `isPublic` flag and course binding.
 */
export function visibilityLabelOf(item: { isPublic: boolean; courseId?: string | null }): VisibilityLabel {
  if (item.isPublic) return 'Public';
  return item.courseId ? 'Course Only' : 'Private';
}

/** Minimal content fields needed to decide edit/delete rights. */
export interface EditableContent {
  creatorId?: string | null;
  courseId?: string | null;
  /** Authoritative flag returned by the backend detail endpoints (GET /content/quiz|flashcard|material/:id). */
  canEdit?: boolean;
}

/**
 * Decides whether the signed-in user may edit/delete a content item (UI visibility only;
 * the backend returns 403 otherwise). Mirrors `canModifyContent` on the backend:
 * - system admin: always;
 * - course content (`courseId` set): only a *current* Owner/Co-Instructor of that course
 *   (a former creator demoted to Student loses the right);
 * - personal content: its creator.
 * A backend `canEdit` flag, when present, is authoritative.
 * @param item - Content item.
 * @param currentUser - Signed-in user (`id`, system `role`); defaults to the stored session.
 * @param courseRole - Caller's contextual role in the course the item belongs to, if known.
 * @returns `true` when Edit/Delete actions should be shown.
 */
export function canEditContent(
  item: EditableContent | null | undefined,
  currentUser?: { id?: string; role?: string } | null,
  courseRole?: CourseRole | string | null,
): boolean {
  if (!item) return false;
  const userId = currentUser?.id ?? getCurrentUserId();
  const role = currentUser?.role ?? getCurrentUserRole();
  if (isPlatformAdmin(role)) return true;
  if (typeof item.canEdit === "boolean") return item.canEdit;
  // Course materials follow the caller's current course role, not authorship (Table 5.9)
  if (item.courseId) return canManageCourse(courseRole);
  return !!userId && item.creatorId === userId;
}

/** Human-readable labels of contextual course roles. */
export const COURSE_ROLE_LABELS: Record<CourseRole, string> = {
  OWNER: 'Owner',
  INSTRUCTOR: 'Co-Instructor',
  STUDENT: 'Student',
};

/** Pill colors of contextual course roles. */
export const COURSE_ROLE_COLORS: Record<CourseRole, string> = {
  OWNER: '#f48c06',
  INSTRUCTOR: '#545ae8',
  STUDENT: '#49bbbd',
};
