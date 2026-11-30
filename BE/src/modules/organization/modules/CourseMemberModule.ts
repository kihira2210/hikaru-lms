import { MemberRepository } from '../repositories/MemberRepository';
import { CourseModule } from './CourseModule';
import { ACTIVE_STATUS, Actor, COURSE_MEMBER_ROLES, CourseMemberRole } from '../organization.types';
import { HttpError } from '../../../utils/http.util';

/** ID prefix of synthetic roster rows representing owners without a course membership row. */
export const OWNER_ROW_PREFIX = 'owner-';

/**
 * Validates a course membership role (`STUDENT` or `TEACHER` = Co-Instructor).
 * @param role - Raw role value.
 * @param fallback - Value used when the role is omitted (undefined = required).
 */
function parseMemberRole(role: unknown, fallback?: CourseMemberRole): CourseMemberRole {
  if (role === undefined && fallback) return fallback;
  const upper = typeof role === 'string' ? role.toUpperCase() : '';
  if (!(COURSE_MEMBER_ROLES as readonly string[]).includes(upper)) {
    throw HttpError.badRequest(`"role" must be one of ${COURSE_MEMBER_ROLES.join(', ')}.`);
  }
  return upper as CourseMemberRole;
}

/**
 * Business logic for course rosters and Co-Instructor management (split from CourseModule for size).
 */
export class CourseMemberModule {
  /**
   * @param memberRepository - Membership data access.
   * @param courseModule - Course lookup and ownership checks.
   */
  constructor(
    private readonly memberRepository: MemberRepository = new MemberRepository(),
    private readonly courseModule: CourseModule = new CourseModule(),
  ) {}

  /**
   * Lists course members; any related user (Owner, Co-Instructor or enrolled Student) may view it.
   * Owners (organization owner and course creator) are always listed first with `isOwner: true`
   * and role `OWNER`, even when they have no course-level membership row.
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @returns Flattened member rows (one per user).
   */
  async getCourseMembers(actor: Actor, orgId: string, courseId: string) {
    const course = await this.courseModule.getCourseInOrganization(actor, orgId, courseId);
    if (!course.myRole) throw HttpError.forbidden('Only course members can view the member list.');
    const ownerIds = new Set(course.ownerIds);
    const members = await this.memberRepository.listCourseMembers(courseId);

    // 1. Regular rows; an owner's own row is presented as the fixed OWNER entry
    const rows = members.map((m) => ({
      id: m.id,
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      avatarUrl: m.user.avatarUrl,
      role: ownerIds.has(m.userId) ? 'OWNER' : m.role,
      status: m.status,
      enrollAt: m.enrollAt,
      isOwner: ownerIds.has(m.userId),
    }));
    // 2. Owners without a course row get a synthetic, non-editable entry
    const listed = new Set(rows.map((r) => r.userId));
    const missingOwners = await this.memberRepository.findUsersByIds([...ownerIds].filter((id) => !listed.has(id)));
    const ownerRows = missingOwners.map((u) => ({
      id: `${OWNER_ROW_PREFIX}${u.id}`,
      userId: u.id,
      fullName: u.fullName,
      email: u.email,
      avatarUrl: u.avatarUrl,
      role: 'OWNER',
      status: ACTIVE_STATUS,
      enrollAt: course.createdAt,
      isOwner: true,
    }));
    return [...ownerRows, ...rows].sort((a, b) => Number(b.isOwner) - Number(a.isOwner));
  }

  /**
   * Adds (or re-activates) a user in a course by email (course Owner only).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param payload - `{ email, role? }`, role defaults to `STUDENT`.
   * @returns The membership row.
   */
  async addCourseMember(actor: Actor, orgId: string, courseId: string, payload: { email?: unknown; role?: unknown }) {
    // 1. Validate input and ownership
    if (typeof payload?.email !== 'string' || !payload.email.trim()) throw HttpError.badRequest('"email" is required.');
    const role = parseMemberRole(payload.role, 'STUDENT');
    const course = await this.courseModule.assertCourseOwner(actor, orgId, courseId);

    // 2. Resolve the target account (owners are implicit members)
    const user = await this.memberRepository.findUserByEmail(payload.email.trim().toLowerCase());
    if (!user) throw HttpError.notFound('No user found with this email.');
    if (course.ownerIds.includes(user.id)) throw HttpError.badRequest('This user is the course owner.');

    // 3. Prevent duplicates: reject an active member, otherwise re-activate/create exactly one row
    if (await this.memberRepository.findActiveCourseMembership(user.id, courseId)) {
      throw HttpError.conflict('This user is already a member of the course.');
    }
    const { membership } = await this.memberRepository.upsertMembership({ userId: user.id, orgId, courseId }, role);
    return membership;
  }

  /**
   * Promotes/demotes a member between Student and Co-Instructor (course Owner only).
   * The course owner's own role can never be changed.
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param memberId - Member ID.
   * @param rawRole - New role (`STUDENT` | `TEACHER`).
   */
  async updateCourseMemberRole(actor: Actor, orgId: string, courseId: string, memberId: string, rawRole: unknown) {
    const role = parseMemberRole(rawRole);
    const course = await this.courseModule.assertCourseOwner(actor, orgId, courseId);
    await this.assertEditableMember(memberId, courseId, course.ownerIds, "The course owner's role cannot be changed.");
    return this.memberRepository.updateMember(memberId, { role });
  }

  /**
   * Removes a member from a course (course Owner only). The course owner cannot be removed.
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param memberId - Member ID.
   */
  async removeCourseMember(actor: Actor, orgId: string, courseId: string, memberId: string) {
    const course = await this.courseModule.assertCourseOwner(actor, orgId, courseId);
    const member = await this.assertEditableMember(memberId, courseId, course.ownerIds, 'The course owner cannot be removed.');
    await this.memberRepository.deleteCourseMembership(member.userId, courseId);
    return { id: memberId };
  }

  /**
   * Loads a course membership row and rejects owner rows.
   * @param memberId - Member ID (synthetic owner rows are rejected as well).
   * @param courseId - Course ID.
   * @param ownerIds - Owner user IDs of the course.
   * @param ownerMessage - Error message used when the target is an owner.
   * @throws HttpError(400) for owners, HttpError(404) when the row is missing or in another course.
   */
  private async assertEditableMember(memberId: string, courseId: string, ownerIds: string[], ownerMessage: string) {
    if (memberId.startsWith(OWNER_ROW_PREFIX)) throw HttpError.badRequest(ownerMessage);
    const member = await this.memberRepository.findById(memberId);
    if (!member || member.courseId !== courseId) throw HttpError.notFound('Member not found in this course.');
    if (ownerIds.includes(member.userId)) throw HttpError.badRequest(ownerMessage);
    return member;
  }
}
