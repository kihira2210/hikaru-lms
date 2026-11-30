/**
 * Organization Service API client (/api/v1/org): organizations, courses, course membership
 * and Co-Instructor management with contextual ownership (`isOwner`, `myRole`).
 */
import { apiRequest } from './httpClient';

/** Contextual role of the signed-in user inside a course. */
export type CourseRole = 'OWNER' | 'INSTRUCTOR' | 'STUDENT';

/** `Member.role` values an owner may assign (`TEACHER` = Co-Instructor). */
export type CourseMemberRole = 'STUDENT' | 'TEACHER';

/** Organization row returned by GET /org/my and organization mutations. */
export interface OrganizationDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  ownerId: string;
  status: string;
  isVerified: boolean;
  createdAt: string;
  /** True when the signed-in user owns the organization. */
  isOwner?: boolean;
  /** Distinct ACTIVE people of the organization (owner included). */
  memberCount?: number;
  _count?: { courses: number; members: number };
}

/** Course row returned by the Organization Service (always carries the caller's `myRole`). */
export interface CourseDto {
  id: string;
  organizationId: string;
  createdBy: string;
  title: string;
  description: string | null;
  category: string | null;
  /** Visible only to Owners and Co-Instructors (null otherwise). */
  inviteCode: string | null;
  status: string;
  createdAt: string;
  organization?: { id: string; name: string };
  myRole?: CourseRole | null;
  /** Roster size shown in the Members tab (distinct ACTIVE members plus owners). */
  memberCount?: number;
  _count?: { members: number };
}

/** Payload of GET /org/my. */
export interface MyOrganizationsResponse {
  /** Organizations the user owns or belongs to. */
  organizations: OrganizationDto[];
  /** Courses the user owns, co-teaches or is enrolled in. */
  courses: CourseDto[];
}

/** Body of POST /org/:id/course. */
export interface CreateCoursePayload {
  title: string;
  description?: string;
  category?: string;
  inviteCode?: string;
}

/** Body of PUT /org/:id/course/:cid. */
export interface UpdateCoursePayload {
  title?: string;
  description?: string | null;
  category?: string | null;
  status?: string;
}

/** Course member row returned by GET /org/:id/course/:cid/mems. */
export interface CourseMemberDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  /** `OWNER` for the organization owner / course creator, otherwise `STUDENT` or `TEACHER`. */
  role: string;
  status: string;
  enrollAt: string;
  /** True for course owners: their role is fixed and they cannot be removed. */
  isOwner?: boolean;
}

/** Result of POST /org/course/join-by-code. */
export interface JoinCourseResult {
  course: CourseDto;
  alreadyJoined: boolean;
}

/** Encodes a resource ID for safe use in a URL path segment. */
const seg = (id: string) => encodeURIComponent(id);
/** Builds the base path of a course nested under its organization. */
const coursePath = (orgId: string, courseId: string) => `/org/${seg(orgId)}/course/${seg(courseId)}`;
/** Serializes a JSON request with the given method. */
const json = (method: string, body?: unknown) => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

export const orgApi = {
  /** Fetches the current user's organizations (with `isOwner`) and courses (with `myRole`). */
  getMyOrganizations: () => apiRequest<MyOrganizationsResponse>('/org/my'),

  /**
   * Creates an organization owned by the signed-in user.
   * @param payload - Organization name and optional description.
   */
  createOrganization: (payload: { name: string; description?: string }) =>
    apiRequest<OrganizationDto>('/org', json('POST', payload)),

  /**
   * Updates an owned organization.
   * @param orgId - Organization ID.
   * @param payload - New name and/or description.
   */
  updateOrganization: (orgId: string, payload: { name?: string; description?: string | null }) =>
    apiRequest<OrganizationDto>(`/org/${seg(orgId)}`, json('PUT', payload)),

  /**
   * Deletes an owned organization with all its courses.
   * @param orgId - Organization ID.
   */
  deleteOrganization: (orgId: string) => apiRequest<{ id: string }>(`/org/${seg(orgId)}`, json('DELETE')),

  /**
   * Fetches every course of an organization (newest first) with the caller's `myRole`.
   * @param orgId - Organization ID.
   */
  getOrganizationCourses: (orgId: string) => apiRequest<CourseDto[]>(`/org/${seg(orgId)}/courses`),

  /**
   * Creates a course inside an owned organization.
   * @param orgId - Organization ID.
   * @param payload - Title, description, category and optional invite code.
   */
  createCourse: (orgId: string, payload: CreateCoursePayload) =>
    apiRequest<CourseDto>(`/org/${seg(orgId)}/course`, json('POST', payload)),

  /**
   * Fetches one course with the caller's `myRole`.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   */
  getCourseDetail: (orgId: string, courseId: string) => apiRequest<CourseDto>(coursePath(orgId, courseId)),

  /**
   * Updates a course (course Owner only).
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param payload - Fields to update.
   */
  updateCourse: (orgId: string, courseId: string, payload: UpdateCoursePayload) =>
    apiRequest<CourseDto>(coursePath(orgId, courseId), json('PUT', payload)),

  /**
   * Deletes a course (course Owner only); its content is detached, not deleted.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   */
  deleteCourse: (orgId: string, courseId: string) =>
    apiRequest<{ id: string }>(coursePath(orgId, courseId), json('DELETE')),

  /**
   * Enrolls the signed-in user into a course by its invitation code.
   * @param inviteCode - Course invitation code.
   */
  joinCourseByCode: (inviteCode: string) =>
    apiRequest<JoinCourseResult>('/org/course/join-by-code', json('POST', { inviteCode })),

  /**
   * Lists the members of a course (visible to any course member).
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   */
  getCourseMembers: (orgId: string, courseId: string) =>
    apiRequest<CourseMemberDto[]>(`${coursePath(orgId, courseId)}/mems`),

  /**
   * Adds a user to a course by email (course Owner only).
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param payload - Member email and role (defaults to `STUDENT`).
   */
  addCourseMember: (orgId: string, courseId: string, payload: { email: string; role?: CourseMemberRole }) =>
    apiRequest<CourseMemberDto>(`${coursePath(orgId, courseId)}/members`, json('POST', payload)),

  /**
   * Switches a member between Student and Co-Instructor (course Owner only).
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param memberId - Member ID.
   * @param role - New membership role.
   */
  updateCourseMemberRole: (orgId: string, courseId: string, memberId: string, role: CourseMemberRole) =>
    apiRequest<CourseMemberDto>(`${coursePath(orgId, courseId)}/members/${seg(memberId)}`, json('PATCH', { role })),

  /**
   * Removes a member from a course (course Owner only).
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param memberId - Member ID.
   */
  removeCourseMember: (orgId: string, courseId: string, memberId: string) =>
    apiRequest<{ id: string }>(`${coursePath(orgId, courseId)}/members/${seg(memberId)}`, json('DELETE')),

  /**
   * Issues a new invite code for a course; the previous code stops working (course Owner / SYS_ADMIN only).
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @returns The new invite code.
   */
  regenerateInviteCode: (orgId: string, courseId: string) =>
    apiRequest<{ courseId: string; inviteCode: string }>(`${coursePath(orgId, courseId)}/invite-code`, json('POST')),
};
