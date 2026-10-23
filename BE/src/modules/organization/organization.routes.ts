import { Router } from 'express';
import {
  OrganizationController,
  CourseController,
} from './organization.controllers';
import { authenticateJWT } from '../../middlewares/auth.middleware';

const orgController = new OrganizationController();
const courseController = new CourseController();

export const orgRouter = Router();

orgRouter.use(authenticateJWT);

orgRouter.get('/my', orgController.getMyOrganizations);
orgRouter.post('/', orgController.createOrganization);
orgRouter.get('/:id/courses', courseController.getOrganizationCourses);
orgRouter.post('/:id/course', courseController.createCourse);
orgRouter.post('/course/join-by-code', courseController.joinByCode);
orgRouter.get('/:id/course/:cid/mems', courseController.getCourseMembers);