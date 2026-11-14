/**
 * Centralized HTTP API Client for Hikaru LMS Frontend.
 * Hosts the identity and organization endpoints and re-exports the core HTTP layer,
 * AI API and Content API so existing `import ... from "services/apiClient"` keep working.
 */
import { apiRequest, tokenStorage, type HikaruUser } from './httpClient';

export { ApiError, apiRequest, tokenStorage, toQueryString } from './httpClient';
export type { HikaruUser } from './httpClient';
export * from './aiApi';
export { contentApi } from './contentApi';
export type * from '../types/content';
/** @deprecated Use `SubmittedAttemptDto` from `types/content`. */
export type { SubmittedAttemptDto as SubmittedAttempt } from '../types/content';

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