import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import { AuditEntry, LogFilter, OrgListFilter, ReportListFilter, UserListFilter } from '../admin.types';

/** Public user columns (never exposes the password hash). */
const USER_SELECT = {
  id: true,
  username: true,
  email: true,
  fullName: true,
  avatarUrl: true,
  role: true,
  isSystemAdmin: true,
  status: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

/**
 * Data Access Layer for platform-wide administration queries across
 * User, Organization, Course, content tables, ViolationReport, AILog and SystemLog.
 */
export class SystemRepository {
  private readonly db = prisma;

  /** Returns platform-wide entity counts. */
  async countOverview() {
    const [totalUsers, totalOrgs, totalCourses, totalQuizzes, totalAIRequests] = await this.db.$transaction([
      this.db.user.count(),
      this.db.organization.count(),
      this.db.course.count(),
      this.db.quiz.count(),
      this.db.aILog.count(),
    ]);
    return { totalUsers, totalOrgs, totalCourses, totalQuizzes, totalAIRequests };
  }

  /**
   * Returns raw activity timestamps since a date, used to build daily trends.
   * @param since - Lower bound (inclusive).
   */
  async findActivitySince(since: Date) {
    const [users, attempts, aiLogs] = await this.db.$transaction([
      this.db.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
      this.db.attempt.findMany({ where: { startedAt: { gte: since } }, select: { startedAt: true } }),
      this.db.aILog.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    ]);
    return {
      newUsers: users.map(u => u.createdAt),
      attempts: attempts.map(a => a.startedAt),
      aiRequests: aiLogs.map(l => l.createdAt),
    };
  }

  /**
   * Lists users with keyword, role and status filters.
   * @param filter - Filter and pagination window.
   * @returns User rows and the total count.
   */
  async findUsers(filter: UserListFilter) {
    const where: Prisma.UserWhereInput = {
      ...(filter.role && { role: filter.role }),
      ...(filter.status && { status: filter.status }),
      ...(filter.q && {
        OR: [{ username: { contains: filter.q } }, { email: { contains: filter.q } }, { fullName: { contains: filter.q } }],
      }),
    };
    const [items, total] = await this.db.$transaction([
      this.db.user.findMany({ where, select: USER_SELECT, orderBy: { createdAt: 'desc' }, skip: filter.skip, take: filter.take }),
      this.db.user.count({ where }),
    ]);
    return { items, total };
  }

  /**
   * Finds a user by ID (public columns only).
   * @param userId - User ID.
   */
  async findUserById(userId: string) {
    return await this.db.user.findUnique({ where: { id: userId }, select: USER_SELECT });
  }

  /**
   * Updates a user's status; when locking, all active refresh tokens are revoked atomically.
   * @param userId - User ID.
   * @param status - New account status.
   * @param revokeTokens - Whether to invalidate the user's refresh tokens.
   */
  async updateUserStatus(userId: string, status: string, revokeTokens: boolean) {
    return await this.db.$transaction(async tx => {
      if (revokeTokens) {
        await tx.token.updateMany({ where: { userId, invalidated: false }, data: { invalidated: true } });
      }
      return await tx.user.update({ where: { id: userId }, data: { status }, select: USER_SELECT });
    });
  }

  /**
   * Updates a user's system role and keeps `isSystemAdmin` in sync.
   * @param userId - User ID.
   * @param role - New system role.
   */
  async updateUserRole(userId: string, role: string) {
    return await this.db.user.update({
      where: { id: userId },
      data: { role, isSystemAdmin: role === 'SYS_ADMIN' },
      select: USER_SELECT,
    });
  }

  /**
   * Lists organizations with owner info and member/course counts.
   * @param filter - Keyword and pagination window.
   */
  async findOrganizations(filter: OrgListFilter) {
    const where: Prisma.OrganizationWhereInput = filter.q
      ? { OR: [{ name: { contains: filter.q } }, { slug: { contains: filter.q } }] }
      : {};
    const [items, total] = await this.db.$transaction([
      this.db.organization.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: filter.skip,
        take: filter.take,
        include: {
          owner: { select: { id: true, username: true, email: true } },
          _count: { select: { members: true, courses: true } },
        },
      }),
      this.db.organization.count({ where }),
    ]);
    return { items, total };
  }

  /**
   * Finds an organization by ID.
   * @param orgId - Organization ID.
   */
  async findOrganizationById(orgId: string) {
    return await this.db.organization.findUnique({ where: { id: orgId } });
  }

  /**
   * Sets the verification badge of an organization.
   * @param orgId - Organization ID.
   * @param isVerified - New verification flag.
   */
  async updateOrganizationVerification(orgId: string, isVerified: boolean) {
    return await this.db.organization.update({ where: { id: orgId }, data: { isVerified } });
  }

  /**
   * Deletes an organization (members and courses cascade).
   * @param orgId - Organization ID.
   */
  async deleteOrganization(orgId: string) {
    await this.db.organization.delete({ where: { id: orgId } });
  }

  /**
   * Lists violation reports with reporter info, newest first.
   * @param filter - Status filter and pagination window.
   */
  async findReports(filter: ReportListFilter) {
    const where: Prisma.ViolationReportWhereInput = filter.status ? { status: filter.status } : {};
    const [items, total] = await this.db.$transaction([
      this.db.violationReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: filter.skip,
        take: filter.take,
        include: { reporter: { select: { id: true, username: true, email: true } } },
      }),
      this.db.violationReport.count({ where }),
    ]);
    return { items, total };
  }

  /**
   * Resolves title and creator of reported content items across all content tables.
   * @param ids - Content IDs referenced by reports.
   * @returns Map from content ID to its metadata.
   */
  async findContentMetadata(ids: string[]) {
    const select = { id: true, title: true, creatorId: true } as const;
    const where = { id: { in: ids } };
    const [quizzes, decks, documents, videos] = await this.db.$transaction([
      this.db.quiz.findMany({ where, select }),
      this.db.flashcardDeck.findMany({ where, select }),
      this.db.document.findMany({ where, select }),
      this.db.video.findMany({ where, select }),
    ]);
    return new Map([...quizzes, ...decks, ...documents, ...videos].map(row => [row.id, row]));
  }

  /**
   * Marks every pending report of a content item as RESOLVED.
   * @param contentId - Content ID.
   * @returns Number of updated reports.
   */
  async resolveReportsForContent(contentId: string) {
    const result = await this.db.violationReport.updateMany({
      where: { contentId, status: 'PENDING' },
      data: { status: 'RESOLVED' },
    });
    return result.count;
  }

  /**
   * Lists SystemLog and/or AILog rows within a date range.
   * @param filter - Source, date range, success flag and pagination window.
   */
  async findLogs(filter: LogFilter) {
    const range = filter.from || filter.to ? { gte: filter.from, lte: filter.to } : undefined;
    const sysWhere: Prisma.SystemLogWhereInput = range ? { timestamp: range } : {};
    const aiWhere: Prisma.AILogWhereInput = {
      ...(range && { createdAt: range }),
      ...(filter.isSuccess !== undefined && { isSuccess: filter.isSuccess }),
    };
    const page = { skip: filter.skip, take: filter.take };

    const [systemLogs, aiLogs] = await Promise.all([
      filter.source === 'ai'
        ? null
        : this.db.$transaction([
            this.db.systemLog.findMany({ where: sysWhere, orderBy: { timestamp: 'desc' }, ...page, include: { actor: { select: { id: true, username: true } } } }),
            this.db.systemLog.count({ where: sysWhere }),
          ]),
      filter.source === 'system'
        ? null
        : this.db.$transaction([
            this.db.aILog.findMany({ where: aiWhere, orderBy: { createdAt: 'desc' }, ...page }),
            this.db.aILog.count({ where: aiWhere }),
          ]),
    ]);
    return {
      systemLogs: systemLogs && { items: systemLogs[0], total: systemLogs[1] },
      aiLogs: aiLogs && { items: aiLogs[0], total: aiLogs[1] },
    };
  }

  /**
   * Writes an administrative audit entry.
   * @param entry - Actor, action, target and before/after values.
   */
  async createSystemLog(entry: AuditEntry) {
    await this.db.systemLog.create({ data: entry });
  }
}
