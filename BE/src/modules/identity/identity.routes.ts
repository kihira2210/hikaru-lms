import { Router } from 'express';
import { AuthController, UserController } from './identity.controllers';
import { authenticateJWT } from '../../middlewares/auth.middleware';

const authController = new AuthController();
const userController = new UserController();

export const authRouter = Router();
authRouter.post('/register', authController.register);
authRouter.post('/login', authController.login);
authRouter.post('/refreshToken', authController.refreshToken);

export const userRouter = Router();
userRouter.get('/me', authenticateJWT, userController.getMe);
userRouter.patch('/me', authenticateJWT, userController.updateMe);