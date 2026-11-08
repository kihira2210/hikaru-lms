import { Response } from 'express';
import { PlatformManagerModule } from '../modules/PlatformManagerModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';
import { HttpError, parsePagination, queryString, sendError } from '../../../utils/http.util';

/**
 * Parses an optional ISO date query parameter.
 * @param value - Raw query value.
 * @param field - Parameter name used in the error message.
 * @throws HttpError(400) when the value is not a valid date.
 */
function parseDate(value: unknown, field: string): Date | undefined {
  const raw = queryString(value);
  if (!raw) return undefined;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) throw HttpError.badRequest(`"${field}" must be a valid ISO date.`);
  return date;
}

/**
 * HTTP Controller for platform statistics, organization moderation,
 * content reports and audit logs (/api/v1/admin/*).
 */
export class SystemAdminController {
  private platformModule = new PlatformManagerModule();

  /**
   * GET /api/v1/admin/stats/overview
   * Returns platform totals and the 7-day activity trend.
   */
  getOverviewStats = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      res.status(200).json({ success: true, data: await this.platformModule.getOverviewStats() });
    } catch (error) {
      sendError(res, error, 'GET /admin/stats/overview');
    }
  };

  /**
   * GET /api/v1/admin/orgs?q=&page=&limit=
   * Returns organizations with member count, course count and verification status.
   */
  getOrganizations = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { page, limit, skip } = parsePagination(req.query);
      const data = await this.platformModule.getOrganizations({ q: queryString(req.query.q), skip, take: limit }, page);
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /admin/orgs');
    }
  };

  /**
   * PATCH /api/v1/admin/orgs/:id/verify
   * Body: `{ isVerified: boolean }`.
   */
  verifyOrganization = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const org = await this.platformModule.verifyOrganization(
        req.user!.userId,
        req.params.id as string,
        req.body?.isVerified,
        req.ip,
      );
      res.status(200).json({ success: true, data: org });
    } catch (error) {
      sendError(res, error, 'PATCH /admin/orgs/:id/verify');
    }
  };

  /**
   * DELETE /api/v1/admin/orgs/:id
   * Removes an organization with cascading cleanup and writes an audit entry.
   */
  deleteOrganization = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const data = await this.platformModule.deleteOrganization(req.user!.userId, req.params.id as string, req.ip);
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'DELETE /admin/orgs/:id');
    }
  };

  /**
   * GET /api/v1/admin/content/reports?status=&page=&limit=
   * Lists violation reports with reporter and target content metadata.
   */
  getContentReports = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { page, limit, skip } = parsePagination(req.query);
      const status = queryString(req.query.status)?.toUpperCase();
      const data = await this.platformModule.getContentReports({ status, skip, take: limit }, page);
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /admin/content/reports');
    }
  };

  /**
   * DELETE /api/v1/admin/content/:id
   * Force-deletes a violating content item and resolves its pending reports.
   */
  removeReportedContent = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const data = await this.platformModule.removeReportedContent(
        req.user!.userId,
        req.user!.role,
        req.params.id as string,
        req.ip,
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'DELETE /admin/content/:id');
    }
  };

  /**
   * GET /api/v1/admin/system/logs?source=all|system|ai&from=&to=&success=&page=&limit=
   * Returns paginated audit logs and AI usage telemetry; `success=false` lists failed AI calls.
   */
  getSystemLogs = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { page, limit, skip } = parsePagination(req.query);
      const source = queryString(req.query.source)?.toLowerCase() ?? 'all';
      if (source !== 'all' && source !== 'system' && source !== 'ai') {
        throw HttpError.badRequest('"source" must be one of all, system, ai.');
      }
      const success = queryString(req.query.success);
      const data = await this.platformModule.getSystemLogs(
        {
          source,
          from: parseDate(req.query.from, 'from'),
          to: parseDate(req.query.to, 'to'),
          isSuccess: success === undefined ? undefined : success === 'true',
          skip,
          take: limit,
        },
        page,
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /admin/system/logs');
    }
  };
}
