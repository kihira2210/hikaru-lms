/**
 * Client-side role helpers. These only drive UI visibility; the backend
 * enforces the same rules (defense in depth).
 */
import { tokenStorage } from './httpClient';

/** System roles allowed to attach content to a course (backend uses `TEACHER` for instructors). */
const COURSE_CONTENT_MANAGER_ROLES = ['TEACHER', 'INSTRUCTOR', 'ORG_ADMIN', 'SYS_ADMIN'];

/**
 * Checks whether a system role may add or manage course content.
 * @param role - System role (e.g. `STUDENT`, `TEACHER`, `ORG_ADMIN`, `SYS_ADMIN`).
 * @returns `true` for instructors and administrators, `false` for learners or unknown roles.
 */
export function canManageCourseContent(role: string | null | undefined): boolean {
  return !!role && COURSE_CONTENT_MANAGER_ROLES.includes(role.toUpperCase());
}

/**
 * Reads the signed-in user's role from the stored session.
 * @returns The system role, or `undefined` when no session is stored.
 */
export function getCurrentUserRole(): string | undefined {
  const user = tokenStorage.getStoredUser();
  return user?.isSystemAdmin ? 'SYS_ADMIN' : user?.role;
}

/**
 * Checks whether a role uses the staff (management) workspace instead of the learner one.
 * Staff = instructors and administrators; same set as course-content managers.
 * @param role - System role.
 */
export function isStaffRole(role: string | null | undefined): boolean {
  return canManageCourseContent(role);
}

/**
 * Checks whether a role may use the platform admin endpoints (`/admin/*`, SYS_ADMIN only on the backend).
 * @param role - System role.
 */
export function isPlatformAdmin(role: string | null | undefined): boolean {
  return role?.toUpperCase() === 'SYS_ADMIN';
}

/**
 * Checks whether a role may create organizations from the staff workspace.
 * @param role - System role.
 */
export function canCreateOrganization(role: string | null | undefined): boolean {
  const upper = role?.toUpperCase();
  return upper === 'SYS_ADMIN' || upper === 'ORG_ADMIN';
}
