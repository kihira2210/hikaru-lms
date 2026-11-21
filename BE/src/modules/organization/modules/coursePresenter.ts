import { isCourseManagerRole, resolveCourseRole } from './RolePermissionModule';
import { Actor, CourseRole } from '../organization.types';

/** Course row as loaded by `CourseRepository` (organization owner + caller memberships). */
interface CourseWithAccess {
  createdBy: string;
  inviteCode: string | null;
  organization: { id: string; name: string; ownerId: string };
  members: { role: string }[];
}

/**
 * Shapes a course for API responses: adds the caller's `myRole`, hides internal
 * relation data, and exposes `inviteCode` only to Owners and Co-Instructors.
 * @param course - Course loaded with access relations.
 * @param actor - Authenticated caller.
 * @returns The public course view.
 */
export function toCourseView<T extends CourseWithAccess>(course: T, actor: Actor) {
  const { members, organization, inviteCode, ...rest } = course;
  const myRole: CourseRole | null = resolveCourseRole({
    userId: actor.userId,
    systemRole: actor.role,
    orgOwnerId: organization.ownerId,
    createdBy: course.createdBy,
    memberRoles: members.map((m) => m.role),
  });
  return {
    ...rest,
    organization: { id: organization.id, name: organization.name },
    inviteCode: isCourseManagerRole(myRole) ? inviteCode : null,
    myRole,
  };
}
