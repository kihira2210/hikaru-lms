/**
 * Admin Service API client (/api/v1/admin, SYS_ADMIN only): platform statistics,
 * user directory and organization oversight.
 */
import { apiRequest, toQueryString } from './httpClient';

/** Account statuses accepted by PATCH /admin/users/:id/status. */
export const ADMIN_USER_STATUSES = ['ACTIVE', 'LOCKED'] as const;
export type AdminUserStatus = (typeof ADMIN_USER_STATUSES)[number];

/** System roles accepted by PATCH /admin/users/:id/role. */
export const ADMIN_SYSTEM_ROLES = ['STUDENT', 'TEACHER', 'ORG_ADMIN', 'SYS_ADMIN'] as const;
export type AdminSystemRole = (typeof ADMIN_SYSTEM_ROLES)[number];

/** Payload of GET /admin/stats/overview. */
export interface AdminOverviewStats {
  totalUsers: number;
  totalOrgs: number;
  totalCourses: number;
  totalQuizzes: number;
  totalAIRequests: number;
  /** Not persisted yet; always `null` for now. */
  avgAILatencyMs: number | null;
  trends: { days: string[]; newUsers: number[]; quizAttempts: number[]; aiRequests: number[] };
}

/** User row returned by GET /admin/users. */
export interface AdminUserDto {
  id: string;
  username: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  role: string;
  isSystemAdmin: boolean;
  status: string;
  createdAt: string;
}

/** Standard paginated envelope produced by the backend `paginated()` helper. */
export interface PaginatedResult<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** Query parameters of GET /admin/users. */
export interface AdminUserQuery {
  q?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
}

/** Organization row returned by GET /admin/orgs (relation counts are flattened). */
export interface AdminOrganizationDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  status: string;
  isVerified: boolean;
  createdAt: string;
  owner?: { id: string; username: string; email: string };
  memberCount: number;
  courseCount: number;
}

/** Encodes a resource ID for safe use in a URL path segment. */
const seg = (id: string) => encodeURIComponent(id);

/**
 * Fetches platform-wide totals and 7-day activity trends.
 * @returns Overview statistics.
 */
export const getAdminOverviewStats = () => apiRequest<AdminOverviewStats>('/admin/stats/overview');

/**
 * Fetches a paginated user list with optional keyword, role and status filters.
 * @param params - Filter and pagination parameters.
 * @returns Users of the requested page and pagination metadata.
 */
export const getAdminUsers = (params: AdminUserQuery = {}) =>
  apiRequest<PaginatedResult<AdminUserDto>>(`/admin/users${toQueryString(params)}`);

/**
 * Fetches a paginated list of every organization on the platform.
 * @param params - Optional keyword and pagination parameters.
 * @returns Organizations with member/course counts and pagination metadata.
 */
export const getAdminOrgs = (params: { q?: string; page?: number; limit?: number } = {}) =>
  apiRequest<PaginatedResult<AdminOrganizationDto>>(`/admin/orgs${toQueryString(params)}`);

/**
 * Locks or unlocks a user account.
 * @param userId - Target user ID.
 * @param status - New account status.
 * @returns The updated user.
 */
export const updateAdminUserStatus = (userId: string, status: AdminUserStatus) =>
  apiRequest<AdminUserDto>(`/admin/users/${seg(userId)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

/**
 * Assigns a new system role to a user.
 * @param userId - Target user ID.
 * @param role - New system role.
 * @returns The updated user.
 */
export const updateAdminUserRole = (userId: string, role: AdminSystemRole) =>
  apiRequest<AdminUserDto>(`/admin/users/${seg(userId)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });

/**
 * Marks an organization as verified or unverified.
 * @param orgId - Organization ID.
 * @param isVerified - New verification flag.
 * @returns The updated organization.
 */
export const verifyAdminOrg = (orgId: string, isVerified: boolean) =>
  apiRequest<AdminOrganizationDto>(`/admin/orgs/${seg(orgId)}/verify`, {
    method: 'PATCH',
    body: JSON.stringify({ isVerified }),
  });

/**
 * Permanently deletes an organization with its courses and memberships.
 * @param orgId - Organization ID.
 * @returns The deleted organization ID.
 */
export const deleteAdminOrg = (orgId: string) =>
  apiRequest<{ id: string }>(`/admin/orgs/${seg(orgId)}`, { method: 'DELETE' });
