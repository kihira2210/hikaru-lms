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
export function canManageCourse(myRole: CourseRole | null | undefined): boolean {
  return myRole === 'OWNER' || myRole === 'INSTRUCTOR';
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
