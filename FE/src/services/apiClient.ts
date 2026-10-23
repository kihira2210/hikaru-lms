/**
 * Centralized HTTP API Client for Hikaru LMS Frontend.
 * Handles Bearer JWT token injection, error normalization, and domain API calls.
 */

const metaEnv = (import.meta as unknown as { env?: Record<string, string> }).env;
const API_BASE_URL =
  metaEnv?.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

const ACCESS_TOKEN_KEY = 'hikaru_access_token';
const REFRESH_TOKEN_KEY = 'hikaru_refresh_token';
const USER_PROFILE_KEY = 'hikaru_user';

export interface HikaruUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: 'STUDENT' | 'TEACHER' | 'ORG_ADMIN' | 'SYS_ADMIN' | string;
  isSystemAdmin?: boolean;
  avatarUrl?: string;
}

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
  clearSession: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_PROFILE_KEY);
  },
};

/**
 * Generic HTTP request wrapper with automatic Bearer token header injection.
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
    throw new Error(errorMessage);
  }

  return payload.data as T;
}

/**
 * Identity & Authentication API endpoints.
 */
export const identityApi = {
  login: async (identifier: string, password: string) => {
    const data = await apiRequest<{
      user: HikaruUser;
      accessToken: string;
      refreshToken: string;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    tokenStorage.setSession(data.accessToken, data.refreshToken, data.user);
    return data;
  },

  register: async (payload: {
    email: string;
    username: string;
    password: string;
    fullName: string;
  }) => {
    const data = await apiRequest<{
      user: HikaruUser;
      accessToken: string;
      refreshToken: string;
    }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    tokenStorage.setSession(data.accessToken, data.refreshToken, data.user);
    return data;
  },

  getMe: async () => {
    return apiRequest<HikaruUser>('/user/me', { method: 'GET' });
  },

  logout: () => {
    tokenStorage.clearSession();
  },
};

/**
 * Organization & Course API endpoints.
 */
export const organizationApi = {
  getMyOrganizationsAndCourses: async () => {
    return apiRequest<{
      organizations: Array<{
        id: string;
        name: string;
        slug: string;
        description?: string;
        isVerified?: boolean;
        _count?: { courses: number; members: number };
      }>;
      courses: Array<{
        id: string;
        title: string;
        description?: string;
        category?: string;
        inviteCode?: string;
        organizationId: string;
        organization?: { id: string; name: string };
        _count?: { members: number };
      }>;
    }>('/org/my', { method: 'GET' });
  },

  getCoursesByOrg: async (orgId: string) => {
    return apiRequest<any[]>(`/org/${orgId}/courses`, { method: 'GET' });
  },

  joinCourseByCode: async (inviteCode: string) => {
    return apiRequest<any>('/org/course/join-by-code', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },
};