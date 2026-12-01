/**
 * Unit tests for course-scoped content permissions (Table 5.9: Owner / Co-Instructor manage every
 * course material), visibility defaults and external link validation. No database: course roles
 * are stubbed on RolePermissionModule.prototype and repositories are in-memory doubles.
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { RolePermissionModule, resolveCourseRole } from '../../src/modules/organization/modules/RolePermissionModule';
import { QuizModule } from '../../src/modules/content/modules/QuizModule';
import { LearningMaterialModule } from '../../src/modules/content/modules/LearningMaterialModule';
import {
  canEditInScope,
  normalizeResourceUrl,
  resolveCreateVisibility,
  visibilityUpdate,
} from '../../src/modules/content/content.access';

type Role = 'OWNER' | 'INSTRUCTOR' | 'STUDENT' | null;

/** Course role returned by the stubbed permission module for every (user, course). */
let stubbedRole: Role = null;
const originalGetCourseAccess = RolePermissionModule.prototype.getCourseAccess;

beforeEach(() => {
  RolePermissionModule.prototype.getCourseAccess = async () => ({ exists: true, courseRole: stubbedRole });
});
afterEach(() => {
  RolePermissionModule.prototype.getCourseAccess = originalGetCourseAccess;
});

const is403 = (e: any) => e.statusCode === 403;

/** Quiz created by another member inside course c1. */
function buildQuizModule() {
  const updates: string[] = [];
  const repo = {
    findQuizOwner: async () => ({ id: 'q1', creatorId: 'author', courseId: 'c1', isPublic: false }),
    updateQuizWithQuestions: async (id: string) => { updates.push(id); return { id }; },
  };
  return { module: new QuizModule(repo as any, {} as any), updates };
}

const quizPayload = {
  title: 'Quiz',
  courseId: 'c1',
  questions: [{ content: 'Q?', options: [{ content: 'A', isAnswer: true }, { content: 'B', isAnswer: false }] }],
} as any;

describe('course managers can modify content created by other members', () => {
  for (const role of ['OWNER', 'INSTRUCTOR'] as const) {
    test(`${role} can update another member's quiz and delete another member's deck`, async () => {
      stubbedRole = role;
      const { module, updates } = buildQuizModule();
      await module.updateQuiz('q1', 'manager', 'STUDENT', quizPayload);
      assert.deepEqual(updates, ['q1']);

      const removed: string[] = [];
      const materials = new LearningMaterialModule(
        { findDeckById: async () => ({ id: 'd1', creatorId: 'author', courseId: 'c1' }), deleteDeck: async (id: string) => { removed.push(id); } } as any,
        {} as any,
        {} as any,
        { findQuizOwner: async () => null } as any,
        { removeItemsByResource: async () => undefined } as any,
      );
      const result = await materials.deleteContent('d1', 'manager', 'STUDENT');
      assert.deepEqual(result, { id: 'd1', type: 'FLASHCARD' });
      assert.deepEqual(removed, ['d1']);
    });
  }

  test('a STUDENT of the course gets 403 on update', async () => {
    stubbedRole = 'STUDENT';
    const { module, updates } = buildQuizModule();
    await assert.rejects(module.updateQuiz('q1', 'learner', 'STUDENT', quizPayload), is403);
    assert.equal(updates.length, 0);
  });

  test('getQuizById returns canEdit=true with answer keys for a Co-Instructor of a private course quiz', async () => {
    stubbedRole = 'INSTRUCTOR';
    const quiz = { id: 'q1', creatorId: 'author', courseId: 'c1', isPublic: false, questions: [] };
    const module = new QuizModule({ findQuizById: async () => quiz } as any, {} as any);
    const view = await module.getQuizById('q1', 'manager', 'STUDENT');
    assert.equal(view.canEdit, true);

    stubbedRole = null;
    await assert.rejects(module.getQuizById('q1', 'outsider', 'STUDENT'), is403);
  });

  test('member roles are compared case-insensitively (TEACHER / INSTRUCTOR / CO_INSTRUCTOR)', () => {
    const base = { userId: 'u', orgOwnerId: 'o', createdBy: 'o' };
    for (const role of ['teacher', 'Instructor', 'CO_INSTRUCTOR']) {
      assert.equal(resolveCourseRole({ ...base, memberRoles: [role] }), 'INSTRUCTOR');
    }
    assert.equal(resolveCourseRole({ ...base, memberRoles: ['student'] }), 'STUDENT');
  });

  test('catalog canEdit: manager of the item course, creator of personal items, or admin', () => {
    const scope = { userId: 'me', isAdmin: false, visibleCourseIds: ['c1', 'c2'], managedCourseIds: new Set(['c1']) };
    assert.equal(canEditInScope({ creatorId: 'other', courseId: 'c1' }, scope), true);
    assert.equal(canEditInScope({ creatorId: 'other', courseId: 'c2' }, scope), false);
    assert.equal(canEditInScope({ creatorId: 'me', courseId: 'c2' }, scope), false);
    assert.equal(canEditInScope({ creatorId: 'me', courseId: null }, scope), true);
    assert.equal(canEditInScope({ creatorId: 'other', courseId: null }, scope), false);
    assert.equal(canEditInScope({ creatorId: 'other', courseId: 'c2' }, { ...scope, isAdmin: true }), true);
  });
});

describe('creator demoted from Co-Instructor to Student loses course content rights', () => {
  /** Quiz authored by `author` inside course c1. */
  const authoredQuiz = { id: 'q1', creatorId: 'author', courseId: 'c1', isPublic: false, questions: [] };

  test('update and delete of their own course content are rejected with 403', async () => {
    stubbedRole = 'STUDENT';
    const { module, updates } = buildQuizModule();
    await assert.rejects(module.updateQuiz('q1', 'author', 'TEACHER', quizPayload), is403);
    assert.equal(updates.length, 0);

    const removed: string[] = [];
    const materials = new LearningMaterialModule(
      { findDeckById: async () => ({ id: 'd1', creatorId: 'author', courseId: 'c1' }), deleteDeck: async (id: string) => { removed.push(id); } } as any,
      {} as any,
      {} as any,
      { findQuizOwner: async () => null } as any,
      { removeItemsByResource: async () => undefined } as any,
    );
    await assert.rejects(materials.deleteContent('d1', 'author', 'TEACHER'), is403);
    assert.equal(removed.length, 0);
  });

  test('getQuizById returns canEdit=false for the demoted creator and true while still Co-Instructor', async () => {
    const module = new QuizModule({ findQuizById: async () => ({ ...authoredQuiz }) } as any, {} as any);
    stubbedRole = 'STUDENT';
    assert.equal((await module.getQuizById('q1', 'author', 'STUDENT')).canEdit, false);
    stubbedRole = 'INSTRUCTOR';
    assert.equal((await module.getQuizById('q1', 'author', 'STUDENT')).canEdit, true);
  });

  test('personal content (no course) stays editable by its creator and SYS_ADMIN only', async () => {
    stubbedRole = null;
    const personal = { ...authoredQuiz, courseId: null };
    const module = new QuizModule({ findQuizById: async () => ({ ...personal }) } as any, {} as any);
    assert.equal((await module.getQuizById('q1', 'author', 'STUDENT')).canEdit, true);
    assert.equal((await module.getQuizById('q1', 'admin', 'SYS_ADMIN')).canEdit, true);
  });
});

describe('visibility defaults and resource links', () => {
  test('new content is private unless isPublic === true; updates keep visibility when omitted', () => {
    assert.equal(resolveCreateVisibility(undefined), false);
    assert.equal(resolveCreateVisibility('true'), false);
    assert.equal(resolveCreateVisibility(true), true);
    assert.deepEqual(visibilityUpdate(undefined), {});
    assert.deepEqual(visibilityUpdate(false), { isPublic: false });
  });

  test('createDocument stores isPublic=false by default (course and personal) and true when requested', async () => {
    stubbedRole = 'OWNER';
    const saved: any[] = [];
    const module = new LearningMaterialModule(
      {} as any,
      { createDocument: async (data: any) => { saved.push(data); return { id: 'doc', ...data }; } } as any,
      {} as any,
      {} as any,
      {} as any,
    );
    await module.createDocument('me', 'STUDENT', { title: 'Course doc', content: 'text', courseId: 'c1' });
    await module.createDocument('me', 'STUDENT', { title: 'Personal doc', content: 'text' });
    await module.createDocument('me', 'STUDENT', { title: 'Shared doc', content: 'text', isPublic: true });
    assert.deepEqual(saved.map((d) => d.isPublic), [false, false, true]);
  });

  test('fileUrl must be empty or an absolute http(s) URL', async () => {
    assert.equal(normalizeResourceUrl(undefined), '');
    assert.equal(normalizeResourceUrl('  https://developer.mozilla.org  '), 'https://developer.mozilla.org');
    assert.throws(() => normalizeResourceUrl('/files/guide.pdf'), (e: any) => e.statusCode === 400);
    assert.throws(() => normalizeResourceUrl('ftp://x.io/a'), (e: any) => e.statusCode === 400);
  });
});
