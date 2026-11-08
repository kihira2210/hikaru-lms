import { Router } from 'express';
import { SystemAdminController } from './controllers/SystemAdminController';
import { UserManageController } from './controllers/UserManageController';
import { authenticateJWT, requireSystemAdmin } from '../../middlewares/auth.middleware';

const systemAdminController = new SystemAdminController();
const userManageController = new UserManageController();

export const adminRouter = Router();

// Every admin endpoint requires a valid JWT and the SYS_ADMIN role.
adminRouter.use(authenticateJWT, requireSystemAdmin);

adminRouter.get('/stats/overview', systemAdminController.getOverviewStats);

adminRouter.get('/users', userManageController.getUsers);
adminRouter.patch('/users/:id/status', userManageController.updateUserStatus);
adminRouter.patch('/users/:id/role', userManageController.updateUserRole);

adminRouter.get('/orgs', systemAdminController.getOrganizations);
adminRouter.patch('/orgs/:id/verify', systemAdminController.verifyOrganization);
adminRouter.delete('/orgs/:id', systemAdminController.deleteOrganization);

// Static path registered before the parameterized delete to avoid route shadowing.
adminRouter.get('/content/reports', systemAdminController.getContentReports);
adminRouter.delete('/content/:id', systemAdminController.removeReportedContent);

adminRouter.get('/system/logs', systemAdminController.getSystemLogs);
