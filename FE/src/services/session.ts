/**
 * Client-side session state for the Hikaru LMS Frontend: API base URL, the
 * localStorage-backed JWT pair / user profile, and the session-revocation event.
 * `httpClient.ts` re-exports everything here for backward compatibility.
 */

const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env;
/**
 * API base URL resolved at build time from `VITE_API_URL` (e.g. the Render backend URL on Vercel).
 * `VITE_API_BASE_URL` is kept as a legacy alias; trailing slashes are stripped.
 */
export const API_BASE_URL = (
  metaEnv?.VITE_API_URL ||
  metaEnv?.VITE_API_BASE_URL ||
  'http://localhost:5000/api/v1'
).replace(/\/+$/, '');

/** Exact 403 message the backend auth middleware returns for LOCKED/BANNED accounts. */
export const ACCOUNT_LOCKED_MESSAGE = 'This account has been locked. Please contact the administrator.';

/** Message shown when the refresh token is expired, revoked or missing. */
export const SESSION_EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';

/** Window event fired when the backend revokes the current session; `detail.message` holds the reason. */
export const SESSION_REVOKED_EVENT = 'hikaru:session-revoked';

const ACCESS_TOKEN_KEY = 'hikaru_access_token';
const REFRESH_TOKEN_KEY = 'hikaru_refresh_token';
const USER_PROFILE_KEY = 'hikaru_user';

/** Authenticated user profile stored alongside the JWT pair. */
export interface HikaruUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: 'STUDENT' | 'TEACHER' | 'ORG_ADMIN' | 'SYS_ADMIN' | string;
  isSystemAdmin?: boolean;
  avatarUrl?: string;
}

/** LocalStorage-backed persistence of the access/refresh tokens and user profile. */
export const tokenStorage = {
  getAccessToken: (): string | null => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: (): string | null => localStorage.getItem(REFRESH_TOKEN_KEY),
  /**
   * Checks whether any token that could restore the session is stored.
   * @returns True when an access token or a refresh token exists.
   */
  hasStoredSession: (): boolean =>
    Boolean(localStorage.getItem(ACCESS_TOKEN_KEY) || localStorage.getItem(REFRESH_TOKEN_KEY)),
  getStoredUser: (): HikaruUser | null => {
    const raw = localStorage.getItem(USER_PROFILE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },
  setSession: (accessToken: string, refreshToken: string, user: HikaruUser) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
  },
  /**
   * Stores a rotated token pair while keeping the cached user profile.
   * @param accessToken - New access token.
   * @param refreshToken - New refresh token; omitted when the backend does not rotate it.
   */
  setTokens: (accessToken: string, refreshToken?: string) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },
  /**
   * Replaces the cached user profile (e.g. with the fresh `GET /user/me` result).
   * @param user - Latest profile returned by the backend.
   */
  setUser: (user: HikaruUser) => {
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(user));
  },
  /**
   * Display name of the signed-in user: full name, then email, then "User".
   * @returns The name shown in headers and profile widgets.
   */
  getDisplayName: (): string => {
    const user = tokenStorage.getStoredUser();
    return user?.fullName?.trim() || user?.email || 'User';
  },
  /**
   * Merges updated profile fields into the cached session user so every
   * header reading `getDisplayName()` reflects the change immediately.
   * @param partialUser - Fields returned by a successful profile update.
   */
  updateUserProfile: (partialUser: Partial<HikaruUser>) => {
    const current = tokenStorage.getStoredUser();
    if (!current) return;
    localStorage.setItem(USER_PROFILE_KEY, JSON.stringify({ ...current, ...partialUser }));
  },
  clearSession: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_PROFILE_KEY);
  },
};

/**
 * Clears the stored session and notifies `App.tsx` to return to the sign-in screen.
 * @param message - Reason shown to the user in a single toast.
 */
export function revokeSession(message: string): void {
  tokenStorage.clearSession();
  window.dispatchEvent(new CustomEvent(SESSION_REVOKED_EVENT, { detail: { message } }));
}
