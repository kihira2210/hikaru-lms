import { prisma } from '../../../config/prisma';
import { ACTIVE_STATUS } from '../organization.types';

/**
 * Data Access Layer for strong-entity Member records across Organizations & Courses.
 */
export class MemberRepository {
  /**
   * Finds the user's membership row of a course, regardless of its status.
   * @param userId - User ID.
   * @param courseId - Course ID.
   */
  async findCourseMembership(userId: string, courseId: string) {
    return prisma.member.findFirst({ where: { userId, courseId } });
  }

  /**
   * Finds a membership row by ID.
   * @param memberId - Member ID.
   */
  async findById(memberId: string) {
    return prisma.member.findUnique({ where: { id: memberId } });
  }

  /**
   * Looks up the minimal identity of a user by email (used when inviting members).
   * @param email - User email.
   * @returns The user's ID and name, or null when no account matches.
   */
  async findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email }, select: { id: true, fullName: true, email: true } });
  }

  /**
   * Adds a user as an active member of an organization and optionally of a course.
   * @param data - User, organization, optional course and membership role.
   */
  async addMember(data: { userId: string; orgId: string; courseId?: string | null; memberRole?: string }) {
    return prisma.member.create({
      data: {
        userId: data.userId,
        orgId: data.orgId,
        courseId: data.courseId ?? null,
        role: data.memberRole || 'STUDENT',
        status: ACTIVE_STATUS,
      },
    });
  }

  /**
   * Updates the role and/or status of a membership.
   * @param memberId - Member ID.
   * @param data - New role and/or status.
   */
  async updateMember(memberId: string, data: { role?: string; status?: string }) {
    return prisma.member.update({ where: { id: memberId }, data });
  }

  /**
   * Deletes a membership row.
   * @param memberId - Member ID.
   */
  async deleteMember(memberId: string) {
    return prisma.member.delete({ where: { id: memberId } });
  }

  /**
   * Lists all members of a course with their public profile fields.
   * Defensively deduplicates by `userId` (keeping the earliest enrollment) so legacy
   * duplicate membership rows never surface twice in the UI.
   * @param courseId - Course ID.
   * @returns One membership row per user, ordered by enrollment date.
   */
  async listCourseMembers(courseId: string) {
    const rows = await prisma.member.findMany({
      where: { courseId },
      include: { user: { select: { id: true, fullName: true, email: true, avatarUrl: true } } },
      orderBy: { enrollAt: 'asc' },
    });
    const seenUserIds = new Set<string>();
    return rows.filter((row) => {
      if (seenUserIds.has(row.userId)) return false;
      seenUserIds.add(row.userId);
      return true;
    });
  }
}
