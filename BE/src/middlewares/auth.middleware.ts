import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UserRepository } from '../modules/identity/identity.repositories';
import { ACCOUNT_LOCKED_MESSAGE, isAccountBlocked } from '../modules/identity/identity.modules';

/**
 * Extended Express Request payload containing authenticated user identity.
 */
export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: string;
  };
}

const JWT_SECRET = process.env.JWT_SECRET || 'hikaru-super-secret-jwt-key-2026';

/** Live account lookup used by the JWT guard (overridable in unit tests). */
export const accountStateReader = {
  read: (userId: string) => new UserRepository().findAccountState(userId),
};

/**
 * Middleware to verify Bearer JWT access tokens on protected routes.
 * Besides the signature, it re-reads the account so that a user locked by an
 * administrator is rejected immediately (403), and the system role always reflects
 * the database instead of the possibly outdated role embedded in the token.
 */
export const authenticateJWT = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      message: 'Authentication required. Missing or invalid Bearer token.',
    });
    return;
  }

  const token = authHeader.split(' ')[1];
  let decoded: { userId: string; email: string; role: string };
  try {
    decoded = jwt.verify(token, JWT_SECRET) as typeof decoded;
  } catch (error) {
    res.status(401).json({
      success: false,
      message: 'Invalid or expired access token.',
    });
    return;
  }

  try {
    // 1. A deleted account invalidates its outstanding tokens
    const account = await accountStateReader.read(decoded.userId);
    if (!account) {
      res.status(401).json({ success: false, message: 'Account no longer exists.' });
      return;
    }
    // 2. A locked account is rejected even with a still-valid access token
    if (isAccountBlocked(account.status)) {
      res.status(403).json({ success: false, message: ACCOUNT_LOCKED_MESSAGE });
      return;
    }
    // 3. Use the current system role (a demoted admin loses privileges at once)
    req.user = { ...decoded, role: String(account.role) };
    next();
  } catch (error) {
    console.error('[Auth] Failed to verify account state:', error);
    res.status(500).json({ success: false, message: 'Unable to verify account status.' });
  }
};

/**
 * Middleware restricting a route to system administrators (`SYS_ADMIN`).
 * Must run after `authenticateJWT`.
 */
export const requireSystemAdmin = (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void => {
  if (req.user?.role !== 'SYS_ADMIN') {
    res.status(403).json({
      success: false,
      message: 'System administrator privileges are required.',
    });
    return;
  }
  next();
};
