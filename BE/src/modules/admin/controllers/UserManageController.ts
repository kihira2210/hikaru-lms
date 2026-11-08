import { Response } from 'express';
import { UserManagerModule } from '../modules/UserManagerModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';
import { parsePagination, queryString, sendError } from '../../../utils/http.util';

/**
 * HTTP Controller for the administrative user directory (/api/v1/admin/users).
 */
export class UserManageController {
  private userManagerModule = new UserManagerModule();

  /**
   * GET /api/v1/admin/users?q=&role=&status=&page=&limit=
   * Returns a paginated user list with keyword, role and status filters.
   */
  getUsers = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { page, limit, skip } = parsePagination(req.query);
      const data = await this.userManagerModule.getUsers(
        {
          q: queryString(req.query.q),
          role: queryString(req.query.role)?.toUpperCase(),
          status: queryString(req.query.status)?.toUpperCase(),
          skip,
          take: limit,
        },
        page,
      );
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /admin/users');
    }
  };

  /**
   * PATCH /api/v1/admin/users/:id/status
   * Body: `{ status: "ACTIVE" | "LOCKED" }`. Locking also revokes refresh tokens.
   */
  updateUserStatus = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const user = await this.userManagerModule.updateUserStatus(
        req.user!.userId,
        req.params.id as string,
        req.body?.status,
        req.ip,
      );
      res.status(200).json({ success: true, data: user });
    } catch (error) {
      sendError(res, error, 'PATCH /admin/users/:id/status');
    }
  };

  /**
   * PATCH /api/v1/admin/users/:id/role
   * Body: `{ role: "STUDENT" | "TEACHER" | "ORG_ADMIN" | "SYS_ADMIN" }`.
   */
  updateUserRole = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const user = await this.userManagerModule.updateUserRole(
        req.user!.userId,
        req.params.id as string,
        req.body?.role,
        req.ip,
      );
      res.status(200).json({ success: true, data: user });
    } catch (error) {
      sendError(res, error, 'PATCH /admin/users/:id/role');
    }
  };
}
