import { Response } from 'express';
import { CourseModule } from '../modules/CourseModule';
import { CourseMemberModule } from '../modules/CourseMemberModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';
import { sendError, HttpError } from '../../../utils/http.util';
import { actorOf } from './OrganizationController';

/** Reads the `:id` (organization) and `:cid` (course) route parameters. */
const ids = (req: AuthenticatedRequest) => ({ orgId: String(req.params.id), courseId: String(req.params.cid) });

/**
 * HTTP Controller for Course and Course Member endpoints (/api/v1/org/:id/course*).
 */
export class CourseController {
  private courseModule = new CourseModule();
  private memberModule = new CourseMemberModule(undefined, this.courseModule);

  /** GET /api/v1/org/:id/courses — courses of an organization with `myRole`. */
  getOrganizationCourses = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const data = await this.courseModule.getCoursesByOrganization(actorOf(req), String(req.params.id));
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /org/:id/courses');
    }
  };

  /** GET /api/v1/org/:id/course/:cid — course details with `myRole`. */
  getCourse = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { orgId, courseId } = ids(req);
      const data = await this.courseModule.getCourseInOrganization(actorOf(req), orgId, courseId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /org/:id/course/:cid');
    }
  };

  /** POST /api/v1/org/:id/course — Body: `{ title, description?, category?, inviteCode? }`. Org owner only. */
  createCourse = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const body = req.body ?? {};
      const data = await this.courseModule.createCourse(actorOf(req), String(req.params.id), {
        title: body.title,
        description: body.description,
        category: body.category,
        inviteCode: body.inviteCode || body.joinCode,
      });
      res.status(201).json({ success: true, message: 'Course created successfully.', data });
    } catch (error) {
      sendError(res, error, 'POST /org/:id/course');
    }
  };

  /** PUT /api/v1/org/:id/course/:cid — Body: `{ title?, description?, category?, status? }`. Course owner only. */
  updateCourse = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { orgId, courseId } = ids(req);
      const data = await this.courseModule.updateCourse(actorOf(req), orgId, courseId, req.body ?? {});
      res.status(200).json({ success: true, message: 'Course updated successfully.', data });
    } catch (error) {
      sendError(res, error, 'PUT /org/:id/course/:cid');
    }
  };

  /** DELETE /api/v1/org/:id/course/:cid — Course owner only. */
  deleteCourse = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { orgId, courseId } = ids(req);
      const data = await this.courseModule.deleteCourse(actorOf(req), orgId, courseId);
      res.status(200).json({ success: true, message: 'Course deleted successfully.', data });
    } catch (error) {
      sendError(res, error, 'DELETE /org/:id/course/:cid');
    }
  };

  /** POST /api/v1/org/course/join-by-code — Body: `{ inviteCode }` (alias `joinCode`). */
  joinByCode = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const code = req.body?.inviteCode || req.body?.joinCode;
      if (!code) throw HttpError.badRequest('Course inviteCode is required.');
      const result = await this.courseModule.joinCourseByCode(req.user!.userId, String(code).trim());
      const message = result.alreadyJoined ? 'Already enrolled in this course.' : 'Successfully joined the course.';
      res.status(200).json({ success: true, message, data: result });
    } catch (error) {
      sendError(res, error, 'POST /org/course/join-by-code');
    }
  };

  /** POST /api/v1/org/:id/course/:cid/invite-code — issues a new invite code (old one stops working). Owner/SYS_ADMIN only. */
  regenerateInviteCode = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { orgId, courseId } = ids(req);
      const data = await this.courseModule.regenerateInviteCode(actorOf(req), orgId, courseId);
      res.status(200).json({ success: true, message: 'Invite code regenerated successfully.', data });
    } catch (error) {
      sendError(res, error, 'POST /org/:id/course/:cid/invite-code');
    }
  };

  /** GET /api/v1/org/:id/course/:cid/mems — member list, visible to any course member. */
  getCourseMembers = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { orgId, courseId } = ids(req);
      const data = await this.memberModule.getCourseMembers(actorOf(req), orgId, courseId);
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /org/:id/course/:cid/mems');
    }
  };

  /** POST /api/v1/org/:id/course/:cid/members — Body: `{ email, role? }`. Course owner only. */
  addCourseMember = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { orgId, courseId } = ids(req);
      const data = await this.memberModule.addCourseMember(actorOf(req), orgId, courseId, req.body ?? {});
      res.status(201).json({ success: true, message: 'Member added successfully.', data });
    } catch (error) {
      sendError(res, error, 'POST /org/:id/course/:cid/members');
    }
  };

  /** PATCH /api/v1/org/:id/course/:cid/members/:memberId — Body: `{ role }`. Course owner only. */
  updateCourseMemberRole = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { orgId, courseId } = ids(req);
      const memberId = String(req.params.memberId);
      const data = await this.memberModule.updateCourseMemberRole(actorOf(req), orgId, courseId, memberId, req.body?.role);
      res.status(200).json({ success: true, message: 'Member role updated successfully.', data });
    } catch (error) {
      sendError(res, error, 'PATCH /org/:id/course/:cid/members/:memberId');
    }
  };

  /** DELETE /api/v1/org/:id/course/:cid/members/:memberId — Course owner only. */
  removeCourseMember = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { orgId, courseId } = ids(req);
      const data = await this.memberModule.removeCourseMember(actorOf(req), orgId, courseId, String(req.params.memberId));
      res.status(200).json({ success: true, message: 'Member removed successfully.', data });
    } catch (error) {
      sendError(res, error, 'DELETE /org/:id/course/:cid/members/:memberId');
    }
  };
}
