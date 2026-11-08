import { SystemRepository } from '../repositories/SystemRepository';
import { LearningMaterialModule } from '../../content/modules/LearningMaterialModule';
import { LogFilter, OrgListFilter, REPORT_STATUSES, ReportListFilter, ReportStatus } from '../admin.types';
import { HttpError, paginated } from '../../../utils/http.util';

/** Number of days covered by the overview activity trend. */
const TREND_DAYS = 7;

/**
 * Buckets timestamps into per-day counts (UTC, `YYYY-MM-DD`).
 * @param dates - Timestamps to count.
 * @param days - Ordered list of day keys.
 */
function countByDay(dates: Date[], days: string[]): number[] {
  const counts = new Map(days.map(day => [day, 0]));
  for (const date of dates) {
    const key = date.toISOString().slice(0, 10);
    if (counts.has(key)) counts.set(key, counts.get(key)! + 1);
  }
  return days.map(day => counts.get(day)!);
}

/**
 * Business logic for platform-wide statistics, organization moderation,
 * content report handling and audit log queries.
 */
export class PlatformManagerModule {
  private systemRepository = new SystemRepository();
  private learningMaterialModule = new LearningMaterialModule();

  /**
   * Aggregates platform totals and a 7-day activity trend.
   * @returns Totals plus daily new users, quiz attempts and AI requests.
   */
  async getOverviewStats() {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - (TREND_DAYS - 1));
    const days = Array.from({ length: TREND_DAYS }, (_, i) =>
      new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10),
    );

    const [totals, activity] = await Promise.all([
      this.systemRepository.countOverview(),
      this.systemRepository.findActivitySince(start),
    ]);
    return {
      ...totals,
      // AILog does not persist latency yet, so the average cannot be computed from the database
      avgAILatencyMs: null,
      trends: {
        days,
        newUsers: countByDay(activity.newUsers, days),
        quizAttempts: countByDay(activity.attempts, days),
        aiRequests: countByDay(activity.aiRequests, days),
      },
    };
  }

  /**
   * Returns a paginated organization list with member and course counts.
   * @param filter - Keyword and pagination window.
   * @param page - 1-based page number (for metadata).
   */
  async getOrganizations(filter: OrgListFilter, page: number) {
    const { items, total } = await this.systemRepository.findOrganizations(filter);
    const rows = items.map(({ _count, ...org }) => ({ ...org, memberCount: _count.members, courseCount: _count.courses }));
    return paginated(rows, total, page, filter.take);
  }

  /**
   * Sets or removes the verification badge of an organization.
   * @param adminId - Acting administrator ID.
   * @param orgId - Organization ID.
   * @param isVerified - New verification flag.
   * @param ipAddress - Client IP for the audit log.
   * @returns The updated organization.
   */
  async verifyOrganization(adminId: string, orgId: string, isVerified: unknown, ipAddress?: string) {
    if (typeof isVerified !== 'boolean') throw HttpError.badRequest('"isVerified" must be a boolean.');
    const org = await this.systemRepository.findOrganizationById(orgId);
    if (!org) throw HttpError.notFound('Organization not found.');

    const updated = await this.systemRepository.updateOrganizationVerification(orgId, isVerified);
    await this.systemRepository.createSystemLog({
      actorId: adminId,
      action: 'ORG_VERIFY_UPDATE',
      targetEntity: `Organization:${orgId}`,
      oldValue: String(org.isVerified),
      newValue: String(isVerified),
      ipAddress,
    });
    return updated;
  }

  /**
   * Deletes an organization (cascading members and courses) and audits the action.
   * @param adminId - Acting administrator ID.
   * @param orgId - Organization ID.
   * @param ipAddress - Client IP for the audit log.
   */
  async deleteOrganization(adminId: string, orgId: string, ipAddress?: string) {
    const org = await this.systemRepository.findOrganizationById(orgId);
    if (!org) throw HttpError.notFound('Organization not found.');

    await this.systemRepository.deleteOrganization(orgId);
    await this.systemRepository.createSystemLog({
      actorId: adminId,
      action: 'ORG_DELETE',
      targetEntity: `Organization:${orgId}`,
      oldValue: JSON.stringify({ name: org.name, slug: org.slug, ownerId: org.ownerId }),
      ipAddress,
    });
    return { id: orgId };
  }

  /**
   * Lists violation reports enriched with the reported content's title and creator.
   * @param filter - Status filter and pagination window.
   * @param page - 1-based page number (for metadata).
   */
  async getContentReports(filter: ReportListFilter, page: number) {
    if (filter.status && !REPORT_STATUSES.includes(filter.status as ReportStatus)) {
      throw HttpError.badRequest(`"status" must be one of ${REPORT_STATUSES.join(', ')}.`);
    }
    const { items, total } = await this.systemRepository.findReports(filter);
    const contents = await this.systemRepository.findContentMetadata([...new Set(items.map(r => r.contentId))]);
    const rows = items.map(report => ({ ...report, content: contents.get(report.contentId) ?? null }));
    return paginated(rows, total, page, filter.take);
  }

  /**
   * Force-deletes a content item and resolves its pending reports.
   * @param adminId - Acting administrator ID.
   * @param role - Acting administrator's system role.
   * @param contentId - Content ID.
   * @param ipAddress - Client IP for the audit log.
   * @returns The deleted content and the number of resolved reports.
   */
  async removeReportedContent(adminId: string, role: string, contentId: string, ipAddress?: string) {
    const deleted = await this.learningMaterialModule.deleteContent(contentId, adminId, role);
    const resolvedReports = await this.systemRepository.resolveReportsForContent(contentId);
    await this.systemRepository.createSystemLog({
      actorId: adminId,
      action: 'CONTENT_FORCE_DELETE',
      targetEntity: `${deleted.type}:${contentId}`,
      newValue: JSON.stringify({ resolvedReports }),
      ipAddress,
    });
    return { ...deleted, resolvedReports };
  }

  /**
   * Returns paginated system audit logs and/or AI usage telemetry.
   * @param filter - Source, date range, success flag and pagination window.
   * @param page - 1-based page number (for metadata).
   */
  async getSystemLogs(filter: LogFilter, page: number) {
    if (filter.from && filter.to && filter.from > filter.to) {
      throw HttpError.badRequest('"from" must be earlier than "to".');
    }
    const { systemLogs, aiLogs } = await this.systemRepository.findLogs(filter);
    return {
      systemLogs: systemLogs && paginated(systemLogs.items, systemLogs.total, page, filter.take),
      aiLogs: aiLogs && paginated(aiLogs.items, aiLogs.total, page, filter.take),
    };
  }
}
