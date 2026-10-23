import { prisma } from '../../config/prisma';

/**
 * Data Access Layer for Organization entities (Aligned with Fig. 16 & schema.prisma).
 */
export class OrganizationRepository {
  /**
   * Retrieves organizations where the user is either owner or an enrolled member.
   */
  async findOrganizationsByUser(userId: string) {
    return prisma.organization.findMany({
      where: {
        OR: [{ ownerId: userId }, { members: { some: { userId } } }],
      },
      include: {
        _count: {
          select: { courses: true, members: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Fallback to retrieve all public/verified organizations for demonstration.
   */
  async findAllOrganizations() {
    return prisma.organization.findMany({
      include: {
        courses: true,
        _count: {
          select: { courses: true, members: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Creates a new Organization with an auto-generated unique slug.
   */
  async createOrganization(data: {
    name: string;
    slug: string;
    description?: string;
    ownerId: string;
  }) {
    return prisma.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        description: data.description,
        ownerId: data.ownerId,
        isVerified: true,
      },
    });
  }
}

/**
 * Data Access Layer for Course entities.
 */
export class CourseRepository {
  /**
   * Retrieves all courses belonging to a specific organization.
   */
  async findByOrganizationId(organizationId: string) {
    return prisma.course.findMany({
      where: { organizationId },
      include: {
        organization: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Retrieves all courses enrolled by or accessible to a user.
   */
  async findCoursesForUser(userId: string) {
    const enrolled = await prisma.course.findMany({
      where: {
        OR: [
          { members: { some: { userId } } },
          { createdBy: userId },
          { organization: { ownerId: userId } },
        ],
      },
      include: {
        organization: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
    });

    if (enrolled.length > 0) return enrolled;

    // Fallback: Return seeded courses (e.g., JavaScript Mastery) so UserHomepage is populated
    return prisma.course.findMany({
      include: {
        organization: { select: { id: true, name: true } },
        _count: { select: { members: true } },
      },
      take: 10,
    });
  }

  /**
   * Finds a course by its unique invitation code (`inviteCode`).
   */
  async findByInviteCode(inviteCode: string) {
    return prisma.course.findUnique({
      where: { inviteCode },
    });
  }

  /**
   * Creates a new course inside an organization.
   */
  async createCourse(data: {
    organizationId: string;
    createdBy: string;
    title: string;
    description?: string;
    inviteCode: string;
  }) {
    return prisma.course.create({
      data: {
        organizationId: data.organizationId,
        createdBy: data.createdBy,
        title: data.title,
        description: data.description,
        inviteCode: data.inviteCode,
      },
    });
  }
}

/**
 * Data Access Layer for strong-entity Member records across Organizations & Courses.
 */
export class MemberRepository {
  /**
   * Checks if a user is a member of an organization or course.
   */
  async findMembership(userId: string, orgId?: string, courseId?: string) {
    return prisma.member.findFirst({
      where: {
        userId,
        ...(orgId ? { orgId } : {}),
        ...(courseId ? { courseId } : {}),
      },
    });
  }

  /**
   * Adds a user as a member to an organization and/or course.
   */
  async addMember(data: {
    userId: string;
    orgId: string;
    courseId?: string;
    memberRole?: string;
  }) {
    return prisma.member.create({
      data: {
        userId: data.userId,
        orgId: data.orgId,
        courseId: data.courseId || null,
        role: data.memberRole || 'STUDENT',
        status: 'ACTIVE',
      },
    });
  }

  /**
   * Lists all members within a specific course.
   */
  async listCourseMembers(courseId: string) {
    return prisma.member.findMany({
      where: { courseId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            fullName: true,
            email: true,
            avatarUrl: true,
            role: true,
          },
        },
      },
    });
  }
}