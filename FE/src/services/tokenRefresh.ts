/**
 * Access-token renewal through `POST /auth/refreshToken` (FR-03), guarded by a
 * single-flight lock so parallel 401 responses share one refresh request.
 */
import {
  ACCOUNT_LOCKED_MESSAGE,
  API_BASE_URL,
  SESSION_EXPIRED_MESSAGE,
  revokeSession,
  tokenStorage,
} from './session';

/** Result of a refresh attempt: the new access token, or why renewal failed. */
export type RefreshOutcome =
  | { ok: true; accessToken: string }
  | { ok: false; status: number; message: string };

/** Endpoints that must never trigger a refresh-and-retry on 401. */
const AUTH_ENDPOINTS = ['/auth/login', '/auth/register', '/auth/refreshToken'];

/** Shared promise of the refresh currently in progress (null when idle). */
let refreshInFlight: Promise<RefreshOutcome> | null = null;

/**
 * Checks whether a 401 on this endpoint may be recovered by refreshing the token.
 * @param endpoint - Path relative to the API base URL.
 * @returns False for login, register and refresh endpoints.
 */
export function isRefreshableEndpoint(endpoint: string): boolean {
  const path = endpoint.split('?')[0];
  return !AUTH_ENDPOINTS.some((authPath) => path.startsWith(authPath));
}

/**
 * Calls the backend refresh endpoint once and stores the rotated token pair.
 * On a definitive failure (401 expired/revoked, 403 locked) the session is revoked.
 * @param refreshToken - Refresh token currently stored.
 * @returns The refresh outcome.
 */
async function performRefresh(refreshToken: string): Promise<RefreshOutcome> {
  let response: Response;
  try {
    // 1. Backend contract: body { refreshToken } -> { success, data: { accessToken, refreshToken } }
    response = await fetch(`${API_BASE_URL}/auth/refreshToken`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    // 2. Network failure: keep the session, the user may simply be offline
    return { ok: false, status: 0, message: 'Unable to reach the server to renew your session.' };
  }

  const payload = await response.json().catch(() => null);
  const accessToken: unknown = payload?.data?.accessToken;
  if (response.ok && payload?.success !== false && typeof accessToken === 'string') {
    // 3. Persist the new access token (and the rotated refresh token when present)
    tokenStorage.setTokens(accessToken, payload.data.refreshToken);
    return { ok: true, accessToken };
  }

  // 4. 401/400 means the refresh token is unusable; 403 means the account is locked
  const message =
    response.status === 403 ? payload?.message || ACCOUNT_LOCKED_MESSAGE : SESSION_EXPIRED_MESSAGE;
  if (response.status === 400 || response.status === 401 || response.status === 403) {
    revokeSession(message);
  }
  return { ok: false, status: response.status, message };
}

/**
 * Renews the access token, reusing the in-flight refresh if one is already running.
 * @returns The refresh outcome shared by every concurrent caller.
 */
export function refreshAccessToken(): Promise<RefreshOutcome> {
  if (refreshInFlight) return refreshInFlight;

  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) {
    return Promise.resolve({ ok: false, status: 401, message: SESSION_EXPIRED_MESSAGE });
  }

  // 1. Publish the promise before awaiting so parallel callers join it
  refreshInFlight = performRefresh(refreshToken).finally(() => {
    // 2. Release the lock once settled so a later expiry can refresh again
    refreshInFlight = null;
  });
  return refreshInFlight;
}
