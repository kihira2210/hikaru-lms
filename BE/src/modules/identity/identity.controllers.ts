import { Request, Response } from 'express';
import {
  AuthenticationModule,
  TokenManagementModule,
  UserModule,
} from './identity.modules';
import { AuthenticatedRequest } from '../../middlewares/auth.middleware';
import { HttpError } from '../../utils/http.util';

/**
 * HTTP Controller for Authentication endpoints (/api/v1/auth/*).
 */
export class AuthController {
  private authModule = new AuthenticationModule();
  private tokenModule = new TokenManagementModule();

  /**
   * POST /api/v1/auth/register
   */
  register = async (req: Request, res: Response): Promise<void> => {
    try {
      // Any client-supplied `role` is deliberately ignored (WB-04)
      const { email, username, password, fullName } = req.body;
      if (!email || !username || !password || !fullName) {
        res.status(400).json({
          success: false,
          message: 'Missing required fields: email, username, password, fullName.',
        });
        return;
      }

      const result = await this.authModule.register({
        email,
        username,
        password,
        fullName,
      });

      res.status(201).json({
        success: true,
        message: 'User registered successfully.',
        data: result,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Registration failed.',
      });
    }
  };

  /**
   * POST /api/v1/auth/login
   */
  login = async (req: Request, res: Response): Promise<void> => {
    try {
      const { identifier, email, username, password } = req.body;
      const loginId = identifier || email || username;

      if (!loginId || !password) {
        res.status(400).json({
          success: false,
          message: 'Please provide email/username and password.',
        });
        return;
      }

      const result = await this.authModule.login(loginId, password);
      res.status(200).json({
        success: true,
        message: 'Login successful.',
        data: result,
      });
    } catch (error: any) {
      // 403 for a locked account, 401 for any other credential failure
      res.status(error instanceof HttpError ? error.statusCode : 401).json({
        success: false,
        message: error.message || 'Authentication failed.',
      });
    }
  };

  /**
   * POST /api/v1/auth/refreshToken
   */
  refreshToken = async (req: Request, res: Response): Promise<void> => {
    try {
      const { refreshToken } = req.body;
      if (!refreshToken) {
        res.status(400).json({
          success: false,
          message: 'Refresh token is required.',
        });
        return;
      }

      const tokens = await this.tokenModule.refreshAccessToken(refreshToken);
      res.status(200).json({
        success: true,
        data: tokens,
      });
    } catch (error: any) {
      res.status(error instanceof HttpError ? error.statusCode : 401).json({
        success: false,
        message: error.message || 'Could not refresh token.',
      });
    }
  };
}

/**
 * HTTP Controller for User profile endpoints (/api/v1/user/*).
 */
export class UserController {
  private userModule = new UserModule();

  /**
   * GET /api/v1/user/me
   */
  getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const profile = await this.userModule.getCurrentUser(userId);
      res.status(200).json({
        success: true,
        data: profile,
      });
    } catch (error: any) {
      res.status(404).json({
        success: false,
        message: error.message || 'Unable to fetch user profile.',
      });
    }
  };

  /**
   * PATCH /api/v1/user/me
   */
  updateMe = async (
    req: AuthenticatedRequest,
    res: Response
  ): Promise<void> => {
    try {
      const userId = req.user!.userId;
      const { fullName, avatarUrl, bio } = req.body;
      const updated = await this.userModule.updateCurrentUser(userId, {
        fullName,
        avatarUrl,
        bio,
      });
      res.status(200).json({
        success: true,
        message: 'Profile updated successfully.',
        data: updated,
      });
    } catch (error: any) {
      res.status(400).json({
        success: false,
        message: error.message || 'Unable to update profile.',
      });
    }
  };
}