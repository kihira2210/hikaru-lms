import { Router } from 'express';
import { OrganizationController } from './controllers/OrganizationController';
import { CourseController } from './controllers/CourseController';
import { authenticateJWT } from '../../middlewares/auth.middleware';

const orgController = new OrganizationController();
const courseController = new CourseController();

export const orgRouter = Router();

// Every Organization Service endpoint requires a valid JWT; ownership is checked per action.
orgRouter.use(authenticateJWT);

// Static paths are registered before parameterized ones to avoid route shadowing.
orgRouter.get('/my', orgController.getMyOrganizations);
orgRouter.post('/course/join-by-code', courseController.joinByCode);

orgRouter.post('/', orgController.createOrganization);
orgRouter.put('/:id', orgController.updateOrganization);
orgRouter.delete('/:id', orgController.deleteOrganization);

orgRouter.get('/:id/courses', courseController.getOrganizationCourses);
orgRouter.post('/:id/course', courseController.createCourse);
orgRouter.get('/:id/course/:cid', courseController.getCourse);
orgRouter.put('/:id/course/:cid', courseController.updateCourse);
orgRouter.delete('/:id/course/:cid', courseController.deleteCourse);
orgRouter.post('/:id/course/:cid/invite-code', courseController.regenerateInviteCode);

orgRouter.get('/:id/course/:cid/mems', courseController.getCourseMembers);
orgRouter.post('/:id/course/:cid/members', courseController.addCourseMember);
orgRouter.patch('/:id/course/:cid/members/:memberId', courseController.updateCourseMemberRole);
orgRouter.delete('/:id/course/:cid/members/:memberId', courseController.removeCourseMember);
