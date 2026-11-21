import { MemberRepository } from '../repositories/MemberRepository';
import { CourseModule } from './CourseModule';
import { ACTIVE_STATUS, Actor, COURSE_MEMBER_ROLES, CourseMemberRole } from '../organization.types';
import { HttpError } from '../../../utils/http.util';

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
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @returns Flattened member rows.
   */
  async getCourseMembers(actor: Actor, orgId: string, courseId: string) {
    const course = await this.courseModule.getCourseInOrganization(actor, orgId, courseId);
    if (!course.myRole) throw HttpError.forbidden('Only course members can view the member list.');
    const members = await this.memberRepository.listCourseMembers(courseId);
    return members.map((m) => ({
      id: m.id,
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      avatarUrl: m.user.avatarUrl,
      role: m.role,
      status: m.status,
      enrollAt: m.enrollAt,
    }));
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
    await this.courseModule.assertCourseOwner(actor, orgId, courseId);

    // 2. Resolve the target account
    const user = await this.memberRepository.findUserByEmail(payload.email.trim().toLowerCase());
    if (!user) throw HttpError.notFound('No user found with this email.');

    // 3. Prevent duplicates: re-activate an inactive row, reject an active one
    const existing = await this.memberRepository.findCourseMembership(user.id, courseId);
    if (existing?.status === ACTIVE_STATUS) throw HttpError.conflict('This user is already a member of the course.');
    if (existing) return this.memberRepository.updateMember(existing.id, { role, status: ACTIVE_STATUS });
    return this.memberRepository.addMember({ userId: user.id, orgId, courseId, memberRole: role });
  }

  /**
   * Promotes/demotes a member between Student and Co-Instructor (course Owner only).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param memberId - Member ID.
   * @param rawRole - New role (`STUDENT` | `TEACHER`).
   */
  async updateCourseMemberRole(actor: Actor, orgId: string, courseId: string, memberId: string, rawRole: unknown) {
    const role = parseMemberRole(rawRole);
    await this.courseModule.assertCourseOwner(actor, orgId, courseId);
    await this.assertMemberOfCourse(memberId, courseId);
    return this.memberRepository.updateMember(memberId, { role });
  }

  /**
   * Removes a member from a course (course Owner only).
   * @param actor - Authenticated caller.
   * @param orgId - Organization ID.
   * @param courseId - Course ID.
   * @param memberId - Member ID.
   */
  async removeCourseMember(actor: Actor, orgId: string, courseId: string, memberId: string) {
    await this.courseModule.assertCourseOwner(actor, orgId, courseId);
    await this.assertMemberOfCourse(memberId, courseId);
    await this.memberRepository.deleteMember(memberId);
    return { id: memberId };
  }

  /**
   * Throws 404 unless the membership row exists and belongs to the course.
   * @param memberId - Member ID.
   * @param courseId - Course ID.
   */
  private async assertMemberOfCourse(memberId: string, courseId: string): Promise<void> {
    const member = await this.memberRepository.findById(memberId);
    if (!member || member.courseId !== courseId) throw HttpError.notFound('Member not found in this course.');
  }
}
