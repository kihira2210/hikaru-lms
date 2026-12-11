import { CourseRepository } from '../repositories/CourseRepository';
import { MemberRepository } from '../repositories/MemberRepository';
import { OrganizationRepository } from '../repositories/OrganizationRepository';
import { RolePermissionModule, isSystemAdmin } from './RolePermissionModule';
import { toCourseView } from './coursePresenter';
import { attachCourseMemberCounts, courseOwnerIds } from './memberCounts';
import { ACTIVE_STATUS, Actor, COURSE_STATUSES, CourseCreatePayload, CourseUpdatePayload } from '../organization.types';
import { HttpError } from '../../../utils/http.util';

/** Attempts made to find an unused auto-generated invite code. */
const INVITE_CODE_ATTEMPTS = 5;

/**
 * Business logic for managing Courses with contextual (Owner / Co-Instructor / Student) permissions.
 */
export class CourseModule {
  /**
   * @param courseRepository - Course data access.
   * @param memberRepository - Membership data access.
   * @param orgRepository - Organization data access.
   * @param permissionModule - Contextual permission checks.
   */
  constructor(
    private readonly courseRepository: CourseRepository = new CourseRepository(),
    private readonly memberRepository: MemberRepository = new MemberRepository(),
    private readonly orgRepository: OrganizationRepository = new OrganizationRepository(),
    private readonly permissionModule: RolePermissionModule = new RolePermissionModule(),
  ) {}

  /**
   * Loads a course nested under an organization and resolves the caller's role.
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID from the route.
   * @param courseId - Course ID from the route.
   * @returns The public course view (with `myRole`).
   * @throws HttpError(404) when the course is missing or belongs to another organization.
   * @throws HttpError(403) when the caller has no contextual role (Owner / Co-Instructor / Student) in the course.
   */
  async getCourseInOrganization(actor: Actor, orgId: string, courseId: string) {
    const course = await this.courseRepository.findById(courseId, actor.userId);
    if (!course || course.organizationId !== orgId) throw HttpError.notFound('Course not found in this organization.');
    const [counted] = await attachCourseMemberCounts([course], this.memberRepository);
    const view = toCourseView(counted, actor);
    // System admins and organization owners resolve to OWNER; unrelated users resolve to null
    if (!view.myRole) throw HttpError.forbidden('You are not a member of this course.');
    return { ...view, ownerIds: courseOwnerIds(course) };
  }

  /**
   * Lists all courses of an organization with the caller's `myRole`.
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @returns Course views of the organization.
   * @throws HttpError(404) when the organization does not exist.
   * @throws HttpError(403) when the caller is neither a system admin, the owner, nor an active member.
   */
  async getCoursesByOrganization(actor: Actor, orgId: string) {
    const org = await this.orgRepository.findById(orgId);
    if (!org) throw HttpError.notFound('Organization not found.');
    const allowed =
      isSystemAdmin(actor) ||
      org.ownerId === actor.userId ||
      (await this.memberRepository.hasActiveOrgMembership(actor.userId, orgId));
    if (!allowed) throw HttpError.forbidden('You are not a member of this organization.');
    const courses = await this.courseRepository.findByOrganizationId(orgId, actor.userId);
    const counted = await attachCourseMemberCounts(courses, this.memberRepository);
    return counted.map((course) => toCourseView(course, actor));
  }

  /**
   * Creates a course inside an organization (organization owner or system admin only).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param payload - Course title, description, category and optional invite code.
   * @returns The created course view.
   */
  async createCourse(actor: Actor, orgId: string, payload: CourseCreatePayload) {
    // 1. Validate input before touching permissions so bad requests return 400
    if (typeof payload?.title !== 'string' || payload.title.trim().length === 0) {
      throw HttpError.badRequest('Course title is required.');
    }
    if (!(await this.orgRepository.findById(orgId))) throw HttpError.notFound('Organization not found.');
    // 2. Only the organization owner may open new courses
    if (!(await this.permissionModule.isOrgOwner(actor.userId, orgId, actor.role))) {
      throw HttpError.forbidden('Only the organization owner can create courses.');
    }
    // 3. Use the requested invite code if free, otherwise generate a unique one
    const inviteCode = await this.resolveInviteCode(payload.inviteCode);
    const created = await this.courseRepository.createCourse({
      organizationId: orgId,
      createdBy: actor.userId,
      title: payload.title.trim(),
      description: payload.description,
      category: payload.category,
      inviteCode,
    });
    return this.getCourseInOrganization(actor, orgId, created.id);
  }

  /**
   * Updates course fields (course Owner only).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param payload - Title, description, category and/or status.
   */
  async updateCourse(actor: Actor, orgId: string, courseId: string, payload: CourseUpdatePayload) {
    await this.assertCourseOwner(actor, orgId, courseId);
    const data: CourseUpdatePayload = {};
    if (payload?.title !== undefined) {
      if (typeof payload.title !== 'string' || payload.title.trim().length === 0) {
        throw HttpError.badRequest('Course title cannot be empty.');
      }
      data.title = payload.title.trim();
    }
    if (payload?.status !== undefined) {
      const status = String(payload.status).toUpperCase();
      if (!(COURSE_STATUSES as readonly string[]).includes(status)) {
        throw HttpError.badRequest(`"status" must be one of ${COURSE_STATUSES.join(', ')}.`);
      }
      data.status = status;
    }
    if (payload?.description !== undefined) data.description = payload.description;
    if (payload?.category !== undefined) data.category = payload.category;
    await this.courseRepository.updateCourse(courseId, data);
    return this.getCourseInOrganization(actor, orgId, courseId);
  }

  /**
   * Deletes a course (course Owner only); attached content is detached, not deleted.
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   */
  async deleteCourse(actor: Actor, orgId: string, courseId: string) {
    await this.assertCourseOwner(actor, orgId, courseId);
    await this.courseRepository.deleteCourse(courseId);
    return { id: courseId };
  }

  /**
   * Enrolls the caller into a course using its invitation code.
   * @param userId - Authenticated user ID.
   * @param inviteCode - Invitation code.
   * @returns The course, membership and whether the user was already enrolled.
   */
  async joinCourseByCode(userId: string, inviteCode: string) {
    const found = await this.courseRepository.findByInviteCode(inviteCode);
    if (!found) throw HttpError.notFound('Invalid course invitation code.');
    // The invite code is a secret: never echo it back in the join response
    const { inviteCode: _secret, ...course } = found;

    // 1. Owners (organization owner / course creator) are already part of the course
    const org = await this.orgRepository.findById(found.organizationId);
    if (org && courseOwnerIds({ createdBy: found.createdBy, organization: org }).includes(userId)) {
      return { course, membership: null, alreadyJoined: true };
    }
    // 2. Only PUBLISHED courses accept new enrollments (DRAFT / ARCHIVED are closed)
    if (String(found.status ?? '').toUpperCase() !== 'PUBLISHED') {
      throw HttpError.badRequest('This course is not open for enrollment.');
    }
    // 3. Re-activate (or create) exactly one row; the course row also attaches the user to the organization
    const { membership, previousStatus } = await this.memberRepository.upsertMembership({
      userId,
      orgId: found.organizationId,
      courseId: found.id,
    });
    return { course, membership, alreadyJoined: previousStatus === ACTIVE_STATUS };
  }

  /**
   * Replaces the course invite code with a fresh unique one, invalidating the old code
   * (course Owner or system admin only).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @returns The new invite code.
   */
  async regenerateInviteCode(actor: Actor, orgId: string, courseId: string) {
    const course = await this.assertCourseOwner(actor, orgId, courseId);
    let inviteCode = await this.resolveInviteCode();
    // A collision with the current code is impossible (it exists in DB), but keep the guard explicit
    if (inviteCode === course.inviteCode) inviteCode = await this.resolveInviteCode();
    await this.courseRepository.updateInviteCode(courseId, inviteCode);
    return { courseId, inviteCode };
  }

  /**
   * Throws unless the caller is the course Owner (organization owner, course creator or system admin).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @returns The course view.
   */
  async assertCourseOwner(actor: Actor, orgId: string, courseId: string) {
    const course = await this.getCourseInOrganization(actor, orgId, courseId);
    if (course.myRole !== 'OWNER') throw HttpError.forbidden('Only the course owner can perform this action.');
    return course;
  }

  /**
   * Returns the requested invite code when unused, otherwise a freshly generated unique code.
   * @param requested - Optional code chosen by the owner.
   * @throws HttpError(409) when the requested code is already taken.
   */
  private async resolveInviteCode(requested?: string): Promise<string> {
    if (typeof requested === 'string' && requested.trim()) {
      const code = requested.trim();
      if (await this.courseRepository.findByInviteCode(code)) throw HttpError.conflict('This invite code is already in use.');
      return code;
    }
    for (let attempt = 0; attempt < INVITE_CODE_ATTEMPTS; attempt += 1) {
      const code = `HKR-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      if (!(await this.courseRepository.findByInviteCode(code))) return code;
    }
    throw new Error('Unable to generate a unique invite code.');
  }
}
