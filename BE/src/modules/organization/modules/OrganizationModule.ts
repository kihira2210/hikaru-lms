import { OrganizationRepository } from '../repositories/OrganizationRepository';
import { CourseRepository } from '../repositories/CourseRepository';
import { RolePermissionModule } from './RolePermissionModule';
import { toCourseView } from './coursePresenter';
import { attachCourseMemberCounts, attachOrgMemberCounts } from './memberCounts';
import { MemberRepository } from '../repositories/MemberRepository';
import { Actor, OrganizationUpdatePayload } from '../organization.types';
import { HttpError } from '../../../utils/http.util';

/**
 * Business logic for managing Organizations (owner-scoped CRUD).
 */
export class OrganizationModule {
  /**
   * @param orgRepository - Organization data access.
   * @param courseRepository - Course data access.
   * @param permissionModule - Contextual permission checks.
   * @param memberRepository - Membership data access (roster counts).
   */
  constructor(
    private readonly orgRepository: OrganizationRepository = new OrganizationRepository(),
    private readonly courseRepository: CourseRepository = new CourseRepository(),
    private readonly permissionModule: RolePermissionModule = new RolePermissionModule(),
    private readonly memberRepository: MemberRepository = new MemberRepository(),
  ) {}

  /**
   * Retrieves the user's organizations (with `isOwner`) and accessible courses (with `myRole`).
   * @param actor - Authenticated caller.
   * @returns `{ organizations, courses }`, both empty when the user has no relations.
   */
  async getMyOrganizationsAndCourses(actor: Actor) {
    const [rawOrgs, rawCourses] = await Promise.all([
      this.orgRepository.findOrganizationsByUser(actor.userId),
      this.courseRepository.findCoursesForUser(actor.userId),
    ]);
    // Member counts = distinct ACTIVE people (matches the Members tab), never raw row counts
    const [organizations, courses] = await Promise.all([
      attachOrgMemberCounts(rawOrgs, this.memberRepository),
      attachCourseMemberCounts(rawCourses, this.memberRepository),
    ]);
    return {
      organizations: organizations.map((org) => ({ ...org, isOwner: org.ownerId === actor.userId })),
      courses: courses.map((course) => toCourseView(course, actor)),
    };
  }

  /**
   * Creates an organization owned by the caller, plus the owner's `ORG_ADMIN` membership.
   * @param userId - Owner ID.
   * @param name - Organization name.
   * @param description - Optional description.
   * @returns The created organization.
   */
  async createOrganization(userId: string, name: unknown, description?: string) {
    if (typeof name !== 'string' || name.trim().length === 0) {
      throw HttpError.badRequest('Organization name is required.');
    }
    // 1. Build a URL-safe slug with a random suffix to keep it unique
    const baseSlug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'org';
    const slug = `${baseSlug}-${Math.random().toString(36).substring(2, 8)}`;
    // 2. Persist the organization together with the owner's membership row
    const org = await this.orgRepository.createOrganizationWithOwner({ name: name.trim(), slug, description, ownerId: userId });
    return { ...org, isOwner: true };
  }

  /**
   * Updates an organization's name/description (owner or system admin only).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param payload - Fields to update.
   * @returns The updated organization.
   */
  async updateOrganization(actor: Actor, orgId: string, payload: OrganizationUpdatePayload) {
    await this.assertOwner(actor, orgId);
    const data: OrganizationUpdatePayload = {};
    if (payload?.name !== undefined) {
      if (typeof payload.name !== 'string' || payload.name.trim().length === 0) {
        throw HttpError.badRequest('Organization name cannot be empty.');
      }
      data.name = payload.name.trim();
    }
    if (payload?.description !== undefined) data.description = payload.description;
    const org = await this.orgRepository.updateOrganization(orgId, data);
    return { ...org, isOwner: org.ownerId === actor.userId };
  }

  /**
   * Deletes an organization with its courses and memberships (owner or system admin only).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @returns The deleted organization ID.
   */
  async deleteOrganization(actor: Actor, orgId: string) {
    await this.assertOwner(actor, orgId);
    await this.orgRepository.deleteOrganization(orgId);
    return { id: orgId };
  }

  /**
   * Throws 404 when the organization is missing and 403 when the caller is not its owner.
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   */
  private async assertOwner(actor: Actor, orgId: string): Promise<void> {
    const org = await this.orgRepository.findById(orgId);
    if (!org) throw HttpError.notFound('Organization not found.');
    if (!(await this.permissionModule.isOrgOwner(actor.userId, orgId, actor.role))) {
      throw HttpError.forbidden('Only the organization owner can perform this action.');
    }
  }
}
