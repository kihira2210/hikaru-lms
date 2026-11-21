import { Response } from 'express';
import { OrganizationModule } from '../modules/OrganizationModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';
import { sendError } from '../../../utils/http.util';
import { Actor } from '../organization.types';

/**
 * Builds the caller identity used by permission checks.
 * @param req - Authenticated request.
 */
export function actorOf(req: AuthenticatedRequest): Actor {
  return { userId: req.user!.userId, role: req.user!.role };
}

/**
 * HTTP Controller for Organization endpoints (/api/v1/org/*).
 */
export class OrganizationController {
  private orgModule = new OrganizationModule();

  /**
   * GET /api/v1/org/my
   * Returns the caller's organizations (with `isOwner`) and courses (with `myRole`).
   */
  getMyOrganizations = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const data = await this.orgModule.getMyOrganizationsAndCourses(actorOf(req));
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /org/my');
    }
  };

  /**
   * POST /api/v1/org
   * Body: `{ name, description? }`. The caller becomes the owner.
   */
  createOrganization = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const org = await this.orgModule.createOrganization(req.user!.userId, req.body?.name, req.body?.description);
      res.status(201).json({ success: true, message: 'Organization created successfully.', data: org });
    } catch (error) {
      sendError(res, error, 'POST /org');
    }
  };

  /**
   * PUT /api/v1/org/:id
   * Body: `{ name?, description? }`. Organization owner or system admin only.
   */
  updateOrganization = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const org = await this.orgModule.updateOrganization(actorOf(req), String(req.params.id), req.body ?? {});
      res.status(200).json({ success: true, message: 'Organization updated successfully.', data: org });
    } catch (error) {
      sendError(res, error, 'PUT /org/:id');
    }
  };

  /**
   * DELETE /api/v1/org/:id
   * Organization owner or system admin only; cascades to courses and memberships.
   */
  deleteOrganization = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const data = await this.orgModule.deleteOrganization(actorOf(req), String(req.params.id));
      res.status(200).json({ success: true, message: 'Organization deleted successfully.', data });
    } catch (error) {
      sendError(res, error, 'DELETE /org/:id');
    }
  };
}
