import { Response } from 'express';
import { OrganizationModule, CourseModule } from './organization.modules';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';

/**
 * HTTP Controller for Organization endpoints (/api/v1/org/*).
 */
export class OrganizationController {
  private orgModule = new OrganizationModule();

  /**
   * GET /api/v1/org/my
   */
  getMyOrganizations = async (
    req: AuthenticatedRequest,
    res: Response
  ): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const result = await this.orgModule.getMyOrganizationsAndCourses(userId);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to retrieve organizations.',
      });
    }
  };

  /**
   * POST /api/v1/org
   */
  createOrganization = async (
    req: AuthenticatedRequest,
    res: Response
  ): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const { name, description } = req.body;
      if (!name) {
        res.status(400).json({
          success: false,
          message: 'Organization name is required.',
        });
        return;
      }

      const org = await this.orgModule.createOrganization(
        userId,
        name,
        description
      );
      res.status(201).json({
        success: true,
        message: 'Organization created successfully.',
        data: org,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Failed to create organization.',
      });
    }
  };
}

/**
 * HTTP Controller for Course endpoints (/api/v1/org/:id/courses, etc.).
 */
export class CourseController {
  private courseModule = new CourseModule();

  /**
   * GET /api/v1/org/:id/courses
   */
  getOrganizationCourses = async (
    req: AuthenticatedRequest,
    res: Response
  ): Promise<void> => {
    try {
      const organizationId = String(req.params.id);
      const courses =
        await this.courseModule.getCoursesByOrganization(organizationId);
      res.status(200).json({
        success: true,
        data: courses,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to fetch organization courses.',
      });
    }
  };

  /**
   * POST /api/v1/org/:id/course
   */
  createCourse = async (
    req: AuthenticatedRequest,
    res: Response
  ): Promise<void> => {
    try {
      const organizationId = String(req.params.id);
      const { title, description, inviteCode, joinCode } = req.body;
      if (!title) {
        res.status(400).json({
          success: false,
          message: 'Course title is required.',
        });
        return;
      }

      const course = await this.courseModule.createCourse(
        req.user!.userId,
        req.user!.role,
        organizationId,
        { title, description, inviteCode: inviteCode || joinCode }
      );

      res.status(201).json({
        success: true,
        message: 'Course created successfully.',
        data: course,
      });
    } catch (error: any) {
      res.status(403).json({
        success: false,
        message: error.message || 'Failed to create course.',
      });
    }
  };

  /**
   * POST /api/v1/org/course/join-by-code
   */
  joinByCode = async (
    req: AuthenticatedRequest,
    res: Response
  ): Promise<void> => {
    try {
      const code = req.body.inviteCode || req.body.joinCode;
      if (!code) {
        res.status(400).json({
          success: false,
          message: 'Course inviteCode is required.',
        });
        return;
      }

      const result = await this.courseModule.joinCourseByCode(
        req.user!.userId,
        String(code)
      );
      res.status(200).json({
        success: true,
        message: result.alreadyJoined
          ? 'Already enrolled in this course.'
          : 'Successfully joined the course.',
        data: result,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Unable to join course.',
      });
    }
  };

  /**
   * GET /api/v1/org/:id/course/:cid/mems
   */
  getCourseMembers = async (
    req: AuthenticatedRequest,
    res: Response
  ): Promise<void> => {
    try {
      const courseId = String(req.params.cid);
      const members = await this.courseModule.getCourseMembers(courseId);
      res.status(200).json({
        success: true,
        data: members,
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to fetch course members.',
      });
    }
  };
}