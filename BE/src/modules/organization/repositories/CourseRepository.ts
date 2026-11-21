import { prisma } from '../../../config/prisma';
import { ACTIVE_STATUS } from '../organization.types';

/**
 * Relations loaded with every course so the caller's contextual role can be resolved
 * without extra queries: the organization owner and the caller's own active memberships.
 * @param userId - Authenticated user ID.
 */
function courseInclude(userId: string) {
  return {
    organization: { select: { id: true, name: true, ownerId: true } },
    members: { where: { userId, status: ACTIVE_STATUS }, select: { role: true } },
    _count: { select: { members: true } },
  };
}

/**
 * Data Access Layer for Course entities.
 */
export class CourseRepository {
  /**
   * Retrieves all courses of an organization (newest first).
   * @param organizationId - Organization ID.
   * @param userId - Caller ID used to load their memberships.
   */
  async findByOrganizationId(organizationId: string, userId: string) {
    return prisma.course.findMany({
      where: { organizationId },
      include: courseInclude(userId),
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Retrieves courses the user created, owns through the organization, or is enrolled in.
   * @param userId - User ID.
   * @returns Matching courses (empty when none).
   */
  async findCoursesForUser(userId: string) {
    return prisma.course.findMany({
      where: {
        OR: [
          { members: { some: { userId, status: ACTIVE_STATUS } } },
          { createdBy: userId },
          { organization: { ownerId: userId } },
        ],
      },
      include: courseInclude(userId),
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Finds a course with the relations needed to resolve the caller's role.
   * @param courseId - Course ID.
   * @param userId - Caller ID used to load their memberships.
   */
  async findById(courseId: string, userId: string) {
    return prisma.course.findUnique({ where: { id: courseId }, include: courseInclude(userId) });
  }

  /**
   * Finds a course by its unique invitation code.
   * @param inviteCode - Invitation code.
   */
  async findByInviteCode(inviteCode: string) {
    return prisma.course.findUnique({ where: { inviteCode } });
  }

  /**
   * Creates a course inside an organization.
   * @param data - Course fields including the creator and a unique invite code.
   */
  async createCourse(data: {
    organizationId: string;
    createdBy: string;
    title: string;
    description?: string;
    category?: string;
    inviteCode: string;
  }) {
    return prisma.course.create({ data });
  }

  /**
   * Updates editable course fields.
   * @param courseId - Course ID.
   * @param data - Fields to update.
   */
  async updateCourse(
    courseId: string,
    data: { title?: string; description?: string | null; category?: string | null; status?: string },
  ) {
    return prisma.course.update({ where: { id: courseId }, data });
  }

  /**
   * Deletes a course; memberships and modules cascade, content is detached (SetNull).
   * @param courseId - Course ID.
   */
  async deleteCourse(courseId: string) {
    return prisma.course.delete({ where: { id: courseId } });
  }
}
