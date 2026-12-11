import { prisma } from '../../../config/prisma';
import { ACTIVE_STATUS } from '../organization.types';
import { dedupeMemberships, planMembershipMerge } from '../modules/membershipMerge';

/** Natural key of a membership row: one row per (user, organization, course). */
export interface MembershipKey {
  userId: string;
  orgId: string;
  courseId: string | null;
}

/**
 * Groups `(groupId, userId)` pairs into a map of distinct user IDs per group.
 * @param pairs - Rows carrying a group ID (course or organization) and a user ID.
 */
function toUserSets(pairs: { groupId: string | null; userId: string }[]): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  for (const { groupId, userId } of pairs) {
    if (!groupId) continue;
    const set = result.get(groupId) ?? new Set<string>();
    set.add(userId);
    result.set(groupId, set);
  }
  return result;
}

/**
 * Data Access Layer for strong-entity Member records across Organizations & Courses.
 */
export class MemberRepository {
  /**
   * Finds the user's ACTIVE membership row of a course.
   * @param userId - User ID.
   * @param courseId - Course ID.
   */
  async findActiveCourseMembership(userId: string, courseId: string) {
    return prisma.member.findFirst({ where: { userId, courseId, status: ACTIVE_STATUS } });
  }

  /**
   * Checks whether the user holds at least one ACTIVE membership (organization- or course-level) in an organization.
   * @param userId - User ID.
   * @param orgId - Organization ID.
   * @returns `true` when an ACTIVE membership row exists.
   */
  async hasActiveOrgMembership(userId: string, orgId: string): Promise<boolean> {
    const row = await prisma.member.findFirst({ where: { userId, orgId, status: ACTIVE_STATUS }, select: { id: true } });
    return row !== null;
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
   * Loads the public profile fields of several users.
   * @param userIds - User IDs.
   */
  async findUsersByIds(userIds: string[]) {
    if (userIds.length === 0) return [];
    return prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, fullName: true, email: true, avatarUrl: true },
    });
  }

  /**
   * Idempotently ensures exactly one ACTIVE row exists for a membership key.
   * Legacy duplicates are deleted (keeping the ACTIVE / highest-role / oldest row) and an
   * inactive row is re-activated instead of creating a new one.
   * @param key - User, organization and optional course.
   * @param role - Role to set; omitted keeps the existing role (new rows default to STUDENT).
   * @returns The surviving membership and its status before the call (null when created).
   */
  async upsertMembership(key: MembershipKey, role?: string) {
    const rows = await prisma.member.findMany({ where: { userId: key.userId, orgId: key.orgId, courseId: key.courseId } });
    const { keep, removeIds } = planMembershipMerge(rows);
    if (removeIds.length > 0) await prisma.member.deleteMany({ where: { id: { in: removeIds } } });

    if (!keep) {
      const membership = await prisma.member.create({
        data: { ...key, role: role || 'STUDENT', status: ACTIVE_STATUS },
      });
      return { membership, previousStatus: null as string | null };
    }
    if (keep.status === ACTIVE_STATUS && (!role || role === keep.role)) {
      return { membership: keep, previousStatus: keep.status };
    }
    const membership = await prisma.member.update({
      where: { id: keep.id },
      data: { status: ACTIVE_STATUS, ...(role ? { role } : {}) },
    });
    return { membership, previousStatus: keep.status };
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
   * Deletes every row of a user's course membership (the row and any legacy duplicate).
   * @param userId - User ID.
   * @param courseId - Course ID.
   */
  async deleteCourseMembership(userId: string, courseId: string) {
    return prisma.member.deleteMany({ where: { userId, courseId } });
  }

  /**
   * Lists the ACTIVE members of a course with their public profile fields,
   * collapsing legacy duplicates to one row per user.
   * @param courseId - Course ID.
   * @returns One membership row per user, ordered by enrollment date.
   */
  async listCourseMembers(courseId: string) {
    const rows = await prisma.member.findMany({
      where: { courseId, status: ACTIVE_STATUS },
      include: { user: { select: { id: true, fullName: true, email: true, avatarUrl: true } } },
    });
    return dedupeMemberships(rows).kept.sort((a, b) => a.enrollAt.getTime() - b.enrollAt.getTime());
  }

  /**
   * Collects the distinct ACTIVE member user IDs of several courses.
   * @param courseIds - Course IDs.
   * @returns Map courseId -> set of user IDs.
   */
  async activeUserIdsByCourse(courseIds: string[]): Promise<Map<string, Set<string>>> {
    if (courseIds.length === 0) return new Map();
    const rows = await prisma.member.findMany({
      where: { courseId: { in: courseIds }, status: ACTIVE_STATUS },
      select: { courseId: true, userId: true },
      distinct: ['courseId', 'userId'],
    });
    return toUserSets(rows.map((r) => ({ groupId: r.courseId, userId: r.userId })));
  }

  /**
   * Collects the distinct ACTIVE member user IDs (organization- or course-level) of several organizations.
   * @param orgIds - Organization IDs.
   * @returns Map orgId -> set of user IDs.
   */
  async activeUserIdsByOrg(orgIds: string[]): Promise<Map<string, Set<string>>> {
    if (orgIds.length === 0) return new Map();
    const rows = await prisma.member.findMany({
      where: { orgId: { in: orgIds }, status: ACTIVE_STATUS },
      select: { orgId: true, userId: true },
      distinct: ['orgId', 'userId'],
    });
    return toUserSets(rows.map((r) => ({ groupId: r.orgId, userId: r.userId })));
  }
}
