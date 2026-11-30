import { MemberRepository } from '../repositories/MemberRepository';

/** Course fields needed to resolve its owners. */
interface CourseOwnership {
  id: string;
  createdBy: string;
  organization: { ownerId: string };
}

/**
 * Owners of a course: the organization owner and the course creator (deduplicated).
 * @param course - Course with its creator and organization owner.
 * @returns Distinct owner user IDs.
 */
export function courseOwnerIds(course: { createdBy: string; organization: { ownerId: string } }): string[] {
  return [...new Set([course.organization.ownerId, course.createdBy])];
}

/**
 * Counts distinct people: active member user IDs plus owners who may have no membership row.
 * @param activeUserIds - Distinct ACTIVE member user IDs (undefined when none).
 * @param ownerIds - Owner user IDs always shown on the roster.
 * @returns The roster size.
 */
export function countRoster(activeUserIds: Set<string> | undefined, ownerIds: string[]): number {
  const roster = new Set(activeUserIds ?? []);
  ownerIds.forEach((id) => roster.add(id));
  return roster.size;
}

/**
 * Adds `memberCount` (and overrides `_count.members`) with the exact roster size shown in the
 * course Members tab: distinct ACTIVE members plus the course owners.
 * @param courses - Courses loaded with their organization owner.
 * @param memberRepository - Membership data access.
 */
export async function attachCourseMemberCounts<T extends CourseOwnership & { _count?: Record<string, number> }>(
  courses: T[],
  memberRepository: MemberRepository,
) {
  const sets = await memberRepository.activeUserIdsByCourse(courses.map((c) => c.id));
  return courses.map((course) => {
    const memberCount = countRoster(sets.get(course.id), courseOwnerIds(course));
    return { ...course, memberCount, _count: { ...(course._count ?? {}), members: memberCount } };
  });
}

/**
 * Adds `memberCount` (and overrides `_count.members`) with the number of distinct ACTIVE
 * people of each organization (organization- or course-level members plus the owner).
 * @param orgs - Organizations with their owner.
 * @param memberRepository - Membership data access.
 */
export async function attachOrgMemberCounts<T extends { id: string; ownerId: string; _count?: Record<string, number> }>(
  orgs: T[],
  memberRepository: MemberRepository,
) {
  const sets = await memberRepository.activeUserIdsByOrg(orgs.map((o) => o.id));
  return orgs.map((org) => {
    const memberCount = countRoster(sets.get(org.id), [org.ownerId]);
    return { ...org, memberCount, _count: { ...(org._count ?? {}), members: memberCount } };
  });
}
