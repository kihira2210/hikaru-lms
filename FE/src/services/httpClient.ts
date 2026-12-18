/**
 * Core HTTP layer for the Hikaru LMS Frontend: normalized API errors, the generic
 * JSON request wrapper with transparent access-token refresh, and re-exports of the
 * session state. Domain API modules (identity, content, AI, ...) build on top of this file.
 */
import { ACCOUNT_LOCKED_MESSAGE, API_BASE_URL, revokeSession, tokenStorage } from './session';
import { isRefreshableEndpoint, refreshAccessToken } from './tokenRefresh';

export {
  ACCOUNT_LOCKED_MESSAGE,
  API_BASE_URL,
  SESSION_EXPIRED_MESSAGE,
  SESSION_REVOKED_EVENT,
  revokeSession,
  tokenStorage,
} from './session';
export type { HikaruUser } from './session';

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
 * Sends one HTTP request with the given access token attached as a Bearer header.
 * @param endpoint - Path relative to the API base URL.
 * @param options - Standard fetch options.
 * @param token - Access token to attach, if any.
 * @returns The raw response and its parsed JSON body (null when not JSON).
 */
async function sendRequest(
  endpoint: string,
  options: RequestInit,
  token: string | null
): Promise<{ response: Response; payload: any }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
  const payload = await response.json().catch(() => null);
  return { response, payload };
}

/**
 * Generic HTTP request wrapper with automatic Bearer token header injection.
 * A 401 on a protected endpoint triggers one token refresh and a single retry.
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
  // 1. Send the request with the currently stored access token
  const usedToken = tokenStorage.getAccessToken();
  let { response, payload } = await sendRequest(endpoint, options, usedToken);

  // 2. On 401, renew the access token (single-flight) and retry exactly once
  if (response.status === 401 && isRefreshableEndpoint(endpoint) && tokenStorage.getRefreshToken()) {
    const latestToken = tokenStorage.getAccessToken();
    let retryToken: string | null = null;
    if (latestToken && latestToken !== usedToken) {
      // 2a. Another request already refreshed the token meanwhile: reuse it
      retryToken = latestToken;
    } else {
      const outcome = await refreshAccessToken();
      // 2b. A failed refresh has already revoked the session (one toast only)
      if (!outcome.ok) throw new ApiError(outcome.message, outcome.status || response.status);
      retryToken = outcome.accessToken;
    }
    ({ response, payload } = await sendRequest(endpoint, options, retryToken));
  }

  // 3. Normalize failures into ApiError
  if (!response.ok || (payload && payload.success === false)) {
    const errorMessage =
      payload?.message || `HTTP Error ${response.status}: ${response.statusText}`;
    // Only the exact lock message revokes the session; RBAC and AI-quota 403s must not sign the user out
    if (response.status === 403 && errorMessage === ACCOUNT_LOCKED_MESSAGE) {
      revokeSession(errorMessage);
    }
    throw new ApiError(errorMessage, response.status);
  }

  return payload.data as T;
}

/**
 * Checks whether a failed request means the resource is missing or no longer accessible
 * (404 / RBAC 403), excluding the locked-account 403 that already revoked the session.
 * @param err - Error thrown by `apiRequest`.
 * @returns True for "not found / forbidden" failures.
 */
export function isAccessDenied(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  return err.status === 404 || (err.status === 403 && err.message !== ACCOUNT_LOCKED_MESSAGE);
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
