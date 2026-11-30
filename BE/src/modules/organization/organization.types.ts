/**
 * Shared types and constants for the Organization Service (organizations, courses, members).
 */

/** Contextual role of a user inside a single course. */
export type CourseRole = 'OWNER' | 'INSTRUCTOR' | 'STUDENT';

/** Course roles allowed to manage course content (quizzes, materials). */
export const COURSE_MANAGER_ROLES: readonly CourseRole[] = ['OWNER', 'INSTRUCTOR'];

/** Course-level `Member.role` values (case-insensitive) that grant Co-Instructor rights. */
export const INSTRUCTOR_MEMBER_ROLES: readonly string[] = ['TEACHER', 'INSTRUCTOR', 'CO_INSTRUCTOR'];

/** `Member.role` values an owner may assign inside a course (`TEACHER` = Co-Instructor). */
export const COURSE_MEMBER_ROLES = ['STUDENT', 'TEACHER'] as const;
export type CourseMemberRole = (typeof COURSE_MEMBER_ROLES)[number];

/** Allowed `Course.status` values. */
export const COURSE_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;

/** `Member.status` value of an active membership. */
export const ACTIVE_STATUS = 'ACTIVE';

/** Authenticated caller identity as decoded from the JWT. */
export interface Actor {
  userId: string;
  role?: string;
  isSystemAdmin?: boolean;
}

/** Editable organization fields. */
export interface OrganizationUpdatePayload {
  name?: string;
  description?: string | null;
}

/** Fields accepted when creating a course. */
export interface CourseCreatePayload {
  title?: string;
  description?: string;
  category?: string;
  inviteCode?: string;
}

/** Editable course fields. */
export interface CourseUpdatePayload {
  title?: string;
  description?: string | null;
  category?: string | null;
  status?: string;
}
