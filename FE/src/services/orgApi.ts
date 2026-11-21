/**
 * Organization Service API client (/api/v1/org): the learner's organizations
 * and the courses of an organization.
 */
import { apiRequest } from './httpClient';

/** Organization row returned by GET /org/my (Prisma `Organization` + relation counts). */
export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  status: string;
  isVerified: boolean;
  createdAt: string;
  _count?: { courses: number; members: number };
}

/** Course row returned by GET /org/my and GET /org/:id/courses. */
export interface CourseDto {
  id: string;
  organizationId: string;
  createdBy: string;
  title: string;
  description: string | null;
  category: string | null;
  inviteCode: string | null;
  status: string;
  createdAt: string;
  organization?: { id: string; name: string };
  _count?: { members: number };
}

/** Payload of GET /org/my. */
export interface MyOrganizationsResponse {
  /** Organizations the user owns or belongs to (all organizations when none). */
  organizations: OrganizationDto[];
  /** Courses the user is enrolled in or manages. */
  courses: CourseDto[];
}

/** Encodes a resource ID for safe use in a URL path segment. */
const seg = (id: string) => encodeURIComponent(id);

export const orgApi = {
  /**
   * Fetches the current user's organizations and accessible courses.
   * @returns Organizations and courses of the signed-in user.
   */
  getMyOrganizations: () => apiRequest<MyOrganizationsResponse>('/org/my'),

  /**
   * Fetches every course of an organization (newest first).
   * @param orgId - Organization ID.
   * @returns The organization's courses.
   */
  getOrganizationCourses: (orgId: string) => apiRequest<CourseDto[]>(`/org/${seg(orgId)}/courses`),

  /**
   * Creates an organization owned by the signed-in user.
   * @param payload - Organization name and optional description.
   * @returns The created organization.
   */
  createOrganization: (payload: { name: string; description?: string }) =>
    apiRequest<OrganizationDto>('/org', { method: 'POST', body: JSON.stringify(payload) }),
};
