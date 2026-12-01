/**
 * Unit tests for membership deduplication, owner protection, join-by-code and invite code rotation.
 * All repositories are replaced by in-memory doubles (no database).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { dedupeMemberships, planMembershipMerge } from '../../src/modules/organization/modules/membershipMerge';
import { countRoster } from '../../src/modules/organization/modules/memberCounts';
import { CourseMemberModule, OWNER_ROW_PREFIX } from '../../src/modules/organization/modules/CourseMemberModule';
import { CourseModule } from '../../src/modules/organization/modules/CourseModule';

const row = (id: string, over: Partial<{ userId: string; role: string; status: string; enrollAt: Date; courseId: string | null }> = {}) => ({
  id,
  userId: 'u1',
  orgId: 'o1',
  courseId: 'c1',
  role: 'STUDENT',
  status: 'ACTIVE',
  enrollAt: new Date('2026-01-01'),
  ...over,
});

describe('membership merge', () => {
  test('keeps the ACTIVE row with the highest role, then the oldest', () => {
    const plan = planMembershipMerge([
      row('a', { status: 'REMOVED', role: 'TEACHER' }),
      row('b', { enrollAt: new Date('2026-02-01'), role: 'TEACHER' }),
      row('c', { role: 'STUDENT' }),
      row('d', { enrollAt: new Date('2026-03-01'), role: 'TEACHER' }),
    ]);
    assert.equal(plan.keep?.id, 'b');
    assert.deepEqual(plan.removeIds.sort(), ['a', 'c', 'd']);
  });

  test('groups by (userId, orgId, courseId) and never merges distinct keys', () => {
    const { kept, removeIds } = dedupeMemberships([
      row('a'),
      row('b'),
      row('c', { userId: 'u2' }),
      row('d', { courseId: null, role: 'ORG_ADMIN' }),
    ]);
    assert.deepEqual(kept.map((r) => r.id).sort(), ['a', 'c', 'd']);
    assert.deepEqual(removeIds, ['b']);
  });

  test('roster count = distinct active users plus owners without double counting', () => {
    assert.equal(countRoster(new Set(['u1', 'owner']), ['owner']), 2);
    assert.equal(countRoster(undefined, ['owner', 'owner']), 1);
  });
});

/** In-memory member repository double. */
class FakeMemberRepo {
  rows = [row('m-owner', { userId: 'owner' }), row('m-stu', { userId: 'stu' }), row('m-old', { userId: 'old', status: 'REMOVED' })];
  updates: { id: string; data: unknown }[] = [];
  upserts: { key: unknown; role?: string }[] = [];
  deleted: string[] = [];
  users: Record<string, { id: string; fullName: string; email: string; avatarUrl: null }> = {
    owner: { id: 'owner', fullName: 'Owner', email: 'owner@x.io', avatarUrl: null },
    creator: { id: 'creator', fullName: 'Creator', email: 'creator@x.io', avatarUrl: null },
    stu: { id: 'stu', fullName: 'Stu', email: 'stu@x.io', avatarUrl: null },
    old: { id: 'old', fullName: 'Old', email: 'old@x.io', avatarUrl: null },
  };

  async findById(id: string) { return this.rows.find((r) => r.id === id) ?? null; }
  async findUserByEmail(email: string) { return Object.values(this.users).find((u) => u.email === email) ?? null; }
  async findUsersByIds(ids: string[]) { return ids.map((id) => this.users[id]).filter(Boolean); }
  async findActiveCourseMembership(userId: string) { return this.rows.find((r) => r.userId === userId && r.status === 'ACTIVE') ?? null; }
  async listCourseMembers() {
    return this.rows.filter((r) => r.status === 'ACTIVE').map((r) => ({ ...r, user: this.users[r.userId] }));
  }
  async updateMember(id: string, data: unknown) { this.updates.push({ id, data }); return { id, ...(data as object) }; }
  async deleteCourseMembership(userId: string) { this.deleted.push(userId); return { count: 1 }; }
  async upsertMembership(key: unknown, role?: string) {
    this.upserts.push({ key, role });
    return { membership: { id: 'm-new' }, previousStatus: 'REMOVED' };
  }
}

/** Course module double: the caller is the Owner of course c1 owned by `owner` and created by `creator`. */
const fakeCourseModule = (myRole: string | null = 'OWNER') => {
  const course = { id: 'c1', myRole, ownerIds: ['owner', 'creator'], createdAt: new Date('2025-12-01'), inviteCode: 'OLD' };
  return {
    getCourseInOrganization: async () => course,
    assertCourseOwner: async () => {
      if (myRole !== 'OWNER') throw Object.assign(new Error('Only the course owner can perform this action.'), { statusCode: 403 });
      return course;
    },
  };
};

const actor = { userId: 'owner', role: 'STUDENT' };

describe('CourseMemberModule owner protection', () => {
  test('lists owners first with isOwner and a synthetic row for owners without a course row', async () => {
    const module = new CourseMemberModule(new FakeMemberRepo() as any, fakeCourseModule() as any);
    const members = await module.getCourseMembers(actor, 'o1', 'c1');
    assert.deepEqual(members.map((m) => [m.userId, m.role, m.isOwner]), [
      ['creator', 'OWNER', true],
      ['owner', 'OWNER', true],
      ['stu', 'STUDENT', false],
    ]);
    assert.equal(members[0].id, `${OWNER_ROW_PREFIX}creator`);
  });

  test('rejects role changes and removal of owners with 400', async () => {
    const repo = new FakeMemberRepo();
    const module = new CourseMemberModule(repo as any, fakeCourseModule() as any);
    const is400 = (e: any) => e.statusCode === 400;
    await assert.rejects(module.updateCourseMemberRole(actor, 'o1', 'c1', 'm-owner', 'STUDENT'), is400);
    await assert.rejects(module.updateCourseMemberRole(actor, 'o1', 'c1', `${OWNER_ROW_PREFIX}creator`, 'TEACHER'), is400);
    await assert.rejects(module.removeCourseMember(actor, 'o1', 'c1', 'm-owner'), is400);
    assert.equal(repo.updates.length + repo.deleted.length, 0);

    await module.updateCourseMemberRole(actor, 'o1', 'c1', 'm-stu', 'TEACHER');
    await module.removeCourseMember(actor, 'o1', 'c1', 'm-stu');
    assert.deepEqual(repo.updates, [{ id: 'm-stu', data: { role: 'TEACHER' } }]);
    assert.deepEqual(repo.deleted, ['stu']);
  });

  test('non-owners cannot manage members (403)', async () => {
    const module = new CourseMemberModule(new FakeMemberRepo() as any, fakeCourseModule('INSTRUCTOR') as any);
    await assert.rejects(module.removeCourseMember(actor, 'o1', 'c1', 'm-stu'), (e: any) => e.statusCode === 403);
  });

  test('add member: owner -> 400, active member -> 409, former member -> re-activated (no new row)', async () => {
    const repo = new FakeMemberRepo();
    const module = new CourseMemberModule(repo as any, fakeCourseModule() as any);
    await assert.rejects(module.addCourseMember(actor, 'o1', 'c1', { email: 'creator@x.io' }), (e: any) => e.statusCode === 400);
    await assert.rejects(module.addCourseMember(actor, 'o1', 'c1', { email: 'stu@x.io' }), (e: any) => e.statusCode === 409);
    await module.addCourseMember(actor, 'o1', 'c1', { email: 'old@x.io', role: 'teacher' });
    assert.deepEqual(repo.upserts, [{ key: { userId: 'old', orgId: 'o1', courseId: 'c1' }, role: 'TEACHER' }]);
  });
});

/** Builds a CourseModule wired to in-memory repositories around course c1. */
function buildCourseModule(previousStatus: string | null = null, status = 'PUBLISHED') {
  const state = { upserts: [] as unknown[], inviteUpdates: [] as string[] };
  const course = {
    id: 'c1', organizationId: 'o1', createdBy: 'owner', title: 'Course', inviteCode: 'OLD', status, createdAt: new Date(),
    organization: { id: 'o1', name: 'Org', ownerId: 'owner' }, members: [] as { role: string }[],
  };
  const courseRepo = {
    findById: async (_id: string, userId: string) => ({ ...course, members: userId === 'stu' ? [{ role: 'STUDENT' }] : [] }),
    findByInviteCode: async (code: string) => (code === 'OLD' ? course : null),
    updateInviteCode: async (_id: string, code: string) => { state.inviteUpdates.push(code); },
  };
  const memberRepo = {
    activeUserIdsByCourse: async () => new Map([['c1', new Set(['stu'])]]),
    upsertMembership: async (key: unknown) => { state.upserts.push(key); return { membership: { id: 'm1' }, previousStatus }; },
  };
  const orgRepo = { findById: async () => ({ id: 'o1', ownerId: 'owner' }) };
  const module = new CourseModule(courseRepo as any, memberRepo as any, orgRepo as any);
  return { module, state };
}

describe('CourseModule join-by-code and invite code rotation', () => {
  test('re-activates the existing row instead of creating a duplicate, and hides the invite code', async () => {
    const { module, state } = buildCourseModule('REMOVED');
    const result = await module.joinCourseByCode('stu', 'OLD');
    assert.equal(result.alreadyJoined, false);
    assert.equal('inviteCode' in result.course, false);
    assert.deepEqual(state.upserts, [{ userId: 'stu', orgId: 'o1', courseId: 'c1' }]);

    const again = await buildCourseModule('ACTIVE').module.joinCourseByCode('stu', 'OLD');
    assert.equal(again.alreadyJoined, true);
  });

  test('the owner joining their own course creates no membership row', async () => {
    const { module, state } = buildCourseModule();
    const result = await module.joinCourseByCode('owner', 'OLD');
    assert.equal(result.alreadyJoined, true);
    assert.equal(state.upserts.length, 0);
  });

  test('DRAFT and ARCHIVED courses reject join-by-code with 400 (no membership created)', async () => {
    for (const status of ['DRAFT', 'ARCHIVED']) {
      const { module, state } = buildCourseModule(null, status);
      await assert.rejects(
        module.joinCourseByCode('stu', 'OLD'),
        (e: any) => e.statusCode === 400 && /not open for enrollment/.test(e.message),
      );
      assert.equal(state.upserts.length, 0);
    }
  });

  test('only the owner can regenerate the invite code, and the new code differs from the old one', async () => {
    const { module, state } = buildCourseModule();
    await assert.rejects(module.regenerateInviteCode({ userId: 'stu', role: 'STUDENT' }, 'o1', 'c1'), (e: any) => e.statusCode === 403);
    const { inviteCode } = await module.regenerateInviteCode({ userId: 'owner', role: 'STUDENT' }, 'o1', 'c1');
    assert.match(inviteCode, /^HKR-[A-Z0-9]+$/);
    assert.notEqual(inviteCode, 'OLD');
    assert.deepEqual(state.inviteUpdates, [inviteCode]);

    const admin = await module.regenerateInviteCode({ userId: 'someone', role: 'SYS_ADMIN' }, 'o1', 'c1');
    assert.notEqual(admin.inviteCode, 'OLD');
  });

  test('course views expose the exact roster size (active members + owners)', async () => {
    const { module } = buildCourseModule();
    const view = await module.getCourseInOrganization({ userId: 'owner' }, 'o1', 'c1');
    assert.equal(view.memberCount, 2);
    assert.equal(view._count.members, 2);
  });
});
