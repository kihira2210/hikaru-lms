import { OrganizationRepository } from '../repositories/OrganizationRepository';
import { CourseRepository } from '../repositories/CourseRepository';
import { COURSE_MANAGER_ROLES, CourseRole, INSTRUCTOR_MEMBER_ROLES } from '../organization.types';

/**
 * Checks whether the caller is the platform administrator.
 * @param user - Caller identity (`role` from the JWT, optional `isSystemAdmin` flag).
 * @returns `true` for system administrators.
 */
export function isSystemAdmin(user?: { role?: string; isSystemAdmin?: boolean } | null): boolean {
  return user?.isSystemAdmin === true || user?.role === 'SYS_ADMIN';
}

/**
 * Resolves a user's contextual course role from already-loaded course data (no queries).
 * @param context - Caller, organization owner, course creator and the caller's active membership roles.
 * @returns `OWNER`, `INSTRUCTOR`, `STUDENT`, or null when the user has no relation to the course.
 */
export function resolveCourseRole(context: {
  userId: string;
  systemRole?: string;
  orgOwnerId: string;
  createdBy: string;
  memberRoles: string[];
}): CourseRole | null {
  // 1. System admins and owners (organization owner or course creator) have full control
  if (isSystemAdmin({ role: context.systemRole })) return 'OWNER';
  if (context.orgOwnerId === context.userId || context.createdBy === context.userId) return 'OWNER';
  // 2. A course-level TEACHER membership makes the user a Co-Instructor (role names compared case-insensitively)
  if (context.memberRoles.some((role) => INSTRUCTOR_MEMBER_ROLES.includes(role.toUpperCase()))) return 'INSTRUCTOR';
  // 3. Any other active course membership means an enrolled student
  return context.memberRoles.length > 0 ? 'STUDENT' : null;
}

/**
 * Checks whether a course role may manage course content and settings.
 * @param courseRole - Contextual course role.
 */
export function isCourseManagerRole(courseRole: CourseRole | null): boolean {
  return courseRole !== null && COURSE_MANAGER_ROLES.includes(courseRole);
}

/**
 * Database-backed contextual permission checks for organizations and courses.
 * Replaces the former global-role shortcut (any TEACHER/ORG_ADMIN managing everything).
 */
export class RolePermissionModule {
  /**
   * @param orgRepository - Organization data access.
   * @param courseRepository - Course data access.
   */
  constructor(
    private readonly orgRepository: OrganizationRepository = new OrganizationRepository(),
    private readonly courseRepository: CourseRepository = new CourseRepository(),
  ) {}

  /**
   * Checks whether the user owns the organization (system admins always pass).
   * @param userId - User ID.
   * @param orgId - Organization ID.
   * @param systemRole - System role from the JWT.
   */
  async isOrgOwner(userId: string, orgId: string, systemRole?: string): Promise<boolean> {
    if (isSystemAdmin({ role: systemRole })) return true;
    const org = await this.orgRepository.findById(orgId);
    return org?.ownerId === userId;
  }

  /**
   * Resolves the user's contextual role inside a course.
   * @param userId - User ID.
   * @param courseId - Course ID.
   * @param systemRole - System role from the JWT.
   * @returns The course role, or null when the course does not exist or the user is unrelated.
   */
  async getCourseRole(userId: string, courseId: string, systemRole?: string): Promise<CourseRole | null> {
    return (await this.getCourseAccess(userId, courseId, systemRole)).courseRole;
  }

  /**
   * Resolves whether a course exists together with the user's contextual role in it.
   * @param userId - User ID.
   * @param courseId - Course ID.
   * @param systemRole - System role from the JWT.
   * @returns `{ exists, courseRole }` (courseRole is null when the course is missing or unrelated).
   */
  async getCourseAccess(
    userId: string,
    courseId: string,
    systemRole?: string,
  ): Promise<{ exists: boolean; courseRole: CourseRole | null }> {
    const course = await this.courseRepository.findById(courseId, userId);
    if (!course) return { exists: false, courseRole: null };
    const courseRole = resolveCourseRole({
      userId,
      systemRole,
      orgOwnerId: course.organization.ownerId,
      createdBy: course.createdBy,
      memberRoles: course.members.map((m) => m.role),
    });
    return { exists: true, courseRole };
  }

  /**
   * Resolves, in two queries, every course the user can see and every course they can manage.
   * Used to scope catalog listings and compute per-row `canEdit` flags without N+1 lookups.
   * @param userId - User ID.
   * @returns Visible course IDs (owned or ACTIVE membership) and managed ones (Owner / Co-Instructor).
   */
  async getCourseAccessSets(userId: string): Promise<{ visible: Set<string>; managed: Set<string> }> {
    const { ownedCourseIds, memberships } = await this.courseRepository.findCourseAccessForUser(userId);
    const managed = new Set(ownedCourseIds);
    const visible = new Set(ownedCourseIds);
    for (const { courseId, role } of memberships) {
      visible.add(courseId);
      if (INSTRUCTOR_MEMBER_ROLES.includes(role.toUpperCase())) managed.add(courseId);
    }
    return { visible, managed };
  }

  /**
   * Checks whether the user may manage a course (Owner or Co-Instructor).
   * @param userId - User ID.
   * @param courseId - Course ID.
   * @param systemRole - System role from the JWT.
   */
  async canManageCourse(userId: string, courseId: string, systemRole?: string): Promise<boolean> {
    return isCourseManagerRole(await this.getCourseRole(userId, courseId, systemRole));
  }
}
