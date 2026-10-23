import {
  OrganizationRepository,
  CourseRepository,
  MemberRepository,
} from './organization.repositories';

/**
 * Business logic for validating user permissions within organizations and courses.
 */
export class RolePermissionModule {
  private memberRepository = new MemberRepository();

  /**
   * Verifies whether a user has administrative/teacher privileges in an organization.
   */
  async canManageOrganization(
    userId: string,
    orgId: string,
    systemRole: string
  ) {
    if (
      systemRole === 'SYS_ADMIN' ||
      systemRole === 'ORG_ADMIN' ||
      systemRole === 'TEACHER'
    ) {
      return true;
    }
    const membership = await this.memberRepository.findMembership(userId, orgId);
    return (
      membership?.role === 'ORG_ADMIN' || membership?.role === 'TEACHER'
    );
  }
}

/**
 * Business logic for managing Organizations.
 */
export class OrganizationModule {
  private orgRepository = new OrganizationRepository();
  private courseRepository = new CourseRepository();

  /**
   * Retrieves the user's organizations along with their enrolled courses.
   */
  async getMyOrganizationsAndCourses(userId: string) {
    let organizations = await this.orgRepository.findOrganizationsByUser(userId);
    if (organizations.length === 0) {
      organizations = await this.orgRepository.findAllOrganizations();
    }

    const courses = await this.courseRepository.findCoursesForUser(userId);
    return { organizations, courses };
  }

  /**
   * Creates a new organization owned by the authenticated user.
   */
  async createOrganization(userId: string, name: string, description?: string) {
    const baseSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug}-${Math.random().toString(36).substring(2, 6)}`;

    return this.orgRepository.createOrganization({
      name,
      slug,
      description,
      ownerId: userId,
    });
  }
}

/**
 * Business logic for managing Courses and Course Memberships.
 */
export class CourseModule {
  private courseRepository = new CourseRepository();
  private memberRepository = new MemberRepository();
  private permissionModule = new RolePermissionModule();

  /**
   * Lists all courses inside a specific organization.
   */
  async getCoursesByOrganization(organizationId: string) {
    return this.courseRepository.findByOrganizationId(organizationId);
  }

  /**
   * Creates a course inside an organization after checking role permissions.
   */
  async createCourse(
    userId: string,
    systemRole: string,
    organizationId: string,
    payload: { title: string; description?: string; inviteCode?: string }
  ) {
    const hasPermission = await this.permissionModule.canManageOrganization(
      userId,
      organizationId,
      systemRole
    );

    if (!hasPermission) {
      throw new Error(
        'Insufficient permissions to create a course in this organization.'
      );
    }

    const generatedCode =
      payload.inviteCode ||
      `HKR-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    return this.courseRepository.createCourse({
      organizationId,
      createdBy: userId,
      title: payload.title,
      description: payload.description,
      inviteCode: generatedCode,
    });
  }

  /**
   * Enrolls a user into a course using an invitation code.
   */
  async joinCourseByCode(userId: string, inviteCode: string) {
    const course = await this.courseRepository.findByInviteCode(inviteCode);
    if (!course) {
      throw new Error('Invalid course invitation code.');
    }

    const existing = await this.memberRepository.findMembership(
      userId,
      course.organizationId,
      course.id
    );
    if (existing) {
      return { course, membership: existing, alreadyJoined: true };
    }

    const membership = await this.memberRepository.addMember({
      userId,
      orgId: course.organizationId,
      courseId: course.id,
      memberRole: 'STUDENT',
    });

    return { course, membership, alreadyJoined: false };
  }

  /**
   * Retrieves all members enrolled in a given course.
   */
  async getCourseMembers(courseId: string) {
    return this.memberRepository.listCourseMembers(courseId);
  }
}