/**
 * Core HTTP layer for the Hikaru LMS Frontend: session token storage,
 * normalized API errors and the generic JSON request wrapper.
 * Domain API modules (identity, content, AI, ...) build on top of this file.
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
 * Error thrown by apiRequest, carrying the HTTP status so callers can
 * distinguish cases such as 408 (AI timeout) from generic failures.
 */
export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Generic HTTP request wrapper with automatic Bearer token header injection.
 * Supports cancellation through `options.signal` (AbortController).
 * @param endpoint - Path relative to the API base URL (e.g. `/content/list`).
 * @param options - Standard fetch options.
 * @returns The `data` field of the backend envelope.
 * @throws ApiError on non-2xx responses or `success: false` payloads.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = tokenStorage.getAccessToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok || (payload && payload.success === false)) {
    const errorMessage =
      payload?.message || `HTTP Error ${response.status}: ${response.statusText}`;
    // Only the exact lock message revokes the session; RBAC and AI-quota 403s must not sign the user out
    if (response.status === 403 && errorMessage === ACCOUNT_LOCKED_MESSAGE) {
      tokenStorage.clearSession();
      window.dispatchEvent(new CustomEvent(SESSION_REVOKED_EVENT, { detail: { message: errorMessage } }));
    }
    throw new ApiError(errorMessage, response.status);
  }

  return payload.data as T;
}

/**
 * Serializes query parameters, skipping `undefined`, `null` and empty strings.
 * @param params - Flat key/value map.
 * @returns A query string including the leading `?`, or an empty string.
 */
export function toQueryString(params: object = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.append(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}
