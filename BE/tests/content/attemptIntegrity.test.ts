/**
 * Unit tests for attempt integrity: visibility check and duplicate rejection on submission
 * (WB-56, WB-57), and results / history totals rebuilt from the Immutable Snapshot (WB-R2, WB-R3).
 */
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { RolePermissionModule } from '../../src/modules/organization/modules/RolePermissionModule';
import { QuizModule } from '../../src/modules/content/modules/QuizModule';
import { buildQuizSnapshot } from '../../src/modules/content/quiz.snapshot';
import { presentAttemptDetail, presentAttemptSummary } from '../../src/modules/content/attempt.presenter';

/** Private course quiz with 3 questions; option "-a" is correct. */
const QUIZ = {
  id: 'quiz-1', title: 'Cells', passingScore: 70, isPublic: false, creatorId: 'teacher', courseId: 'c1',
  questions: [1, 2, 3].map((n) => ({
    id: `q${n}`, content: `Question ${n}`, questionType: 'SINGLE_CHOICE', difficulty: 'EASY',
    explanation: `Why ${n}`, evidenceQuote: `Quote ${n}`, orderIndex: n,
    options: [
      { id: `q${n}-a`, content: `Right ${n}`, isAnswer: true, orderIndex: 0 },
      { id: `q${n}-b`, content: `Wrong ${n}`, isAnswer: false, orderIndex: 1 },
    ],
  })),
};

let courseRole: string | null = null;
const originalGetCourseRole = RolePermissionModule.prototype.getCourseRole;
beforeEach(() => {
  courseRole = null;
  RolePermissionModule.prototype.getCourseRole = async () => courseRole as any;
});
afterEach(() => {
  RolePermissionModule.prototype.getCourseRole = originalGetCourseRole;
});

/** QuizModule with an in-memory quiz and a recorder for saved attempts. */
function buildModule() {
  const saved: any[] = [];
  const quizRepo = { findQuizById: async () => QUIZ };
  const submissionRepo = { createAttemptWithResults: async (data: any) => { saved.push(data); return { id: 'att-1', ...data }; } };
  return { module: new QuizModule(quizRepo as any, submissionRepo as any), saved };
}

const answer = (questionId: string, selectedOptionId: string) => ({ questionId, selectedOptionId });

describe('POST /content/:id/attempt guards', () => {
  test('rejects a duplicated questionId with 400 instead of inflating the score', async () => {
    courseRole = 'STUDENT';
    const { module, saved } = buildModule();
    const answers = Array.from({ length: 10 }, () => answer('q1', 'q1-a'));
    await assert.rejects(module.submitAttempt('quiz-1', 'learner', 'STUDENT', answers), (e: any) => e.statusCode === 400);
    assert.equal(saved.length, 0);
  });

  test('rejects a non-array body and answers without questionId', async () => {
    courseRole = 'STUDENT';
    const { module } = buildModule();
    await assert.rejects(module.submitAttempt('quiz-1', 'learner', 'STUDENT', { foo: 1 }), (e: any) => e.statusCode === 400);
    await assert.rejects(module.submitAttempt('quiz-1', 'learner', 'STUDENT', [{ selectedOptionId: 'x' }]), (e: any) => e.statusCode === 400);
  });

  test('forbids an outsider from submitting to a private course quiz (403)', async () => {
    const { module, saved } = buildModule();
    await assert.rejects(module.submitAttempt('quiz-1', 'outsider', 'STUDENT', []), (e: any) => e.statusCode === 403);
    assert.equal(saved.length, 0);
  });

  test('a course member is graded and the choices are frozen into the snapshot', async () => {
    courseRole = 'STUDENT';
    const { module, saved } = buildModule();
    await module.submitAttempt('quiz-1', 'learner', 'STUDENT', [answer('q1', 'q1-a'), answer('q2', 'q2-b'), answer('q3', 'q3-a')]);
    assert.equal(saved[0].score, 2);
    assert.deepEqual(saved[0].snapshotData.responses.map((r: any) => r.isCorrect), [true, false, true]);
  });
});

describe('Attempt results rebuilt from the Immutable Snapshot', () => {
  const responses = [
    { questionId: 'q1', selectedOptionId: 'q1-a', isCorrect: true },
    { questionId: 'q2', selectedOptionId: 'q2-b', isCorrect: false },
    { questionId: 'q3', selectedOptionId: 'q3-a', isCorrect: true },
  ];
  /** After submission the instructor flipped q1's key and deleted q3 (its Result row cascaded). */
  const liveRows = [
    { id: 'r1', questionId: 'q1', selectedOptionId: 'q1-a', isCorrect: true, questionOrder: 1,
      question: { id: 'q1', options: [{ id: 'q1-a', isAnswer: false }, { id: 'q1-b', isAnswer: true }] } },
    { id: 'r2', questionId: 'q2', selectedOptionId: 'q2-b', isCorrect: false, questionOrder: 2, question: { id: 'q2', options: [] } },
  ];
  const attempt = (snapshotData: unknown) => ({
    id: 'att-1', userId: 'learner', score: 2, snapshotData, aiAnalysisJson: '{"knowledge_gaps":[]}',
    quiz: { id: 'quiz-1', title: 'Cells (renamed)', passingScore: 90, courseId: 'c1' }, results: liveRows,
  });

  test('keeps the original answer key, deleted questions and passing score', () => {
    const detail = presentAttemptDetail(attempt(buildQuizSnapshot(QUIZ, responses)));
    assert.equal(detail.totalQuestions, 3);
    assert.equal(detail.quiz.passingScore, 70);
    assert.equal(detail.quiz.title, 'Cells');
    const q1 = detail.results[0] as any;
    assert.equal(q1.question.options.find((o: any) => o.isAnswer).id, 'q1-a');
    const q3 = detail.results[2] as any;
    assert.equal(q3.questionId, 'q3');
    assert.equal(q3.selectedOptionId, 'q3-a');
    assert.equal(q3.isCorrect, true);
    assert.deepEqual(detail.aiAnalysis, { knowledge_gaps: [] });
  });

  test('older snapshots without responses fall back to the stored Result rows', () => {
    const detail = presentAttemptDetail(attempt(buildQuizSnapshot(QUIZ)));
    assert.equal(detail.results[1].selectedOptionId, 'q2-b');
    assert.equal(detail.results[2].selectedOptionId, null);
  });

  test('legacy attempts without a snapshot keep the live rows', () => {
    const detail = presentAttemptDetail(attempt(null));
    assert.equal(detail.totalQuestions, 2);
    assert.equal(detail.quiz.passingScore, 90);
  });

  test('history rows use the snapshot question count and passing score', () => {
    const live = { title: 'Cells', passingScore: 90, _count: { questions: 2 } };
    const row = presentAttemptSummary({ id: 'att-1', score: 2, snapshotData: buildQuizSnapshot(QUIZ, responses), quiz: live });
    assert.equal(row.totalQuestions, 3);
    assert.equal(row.passingScore, 70);
    assert.equal('snapshotData' in row, false);
    const legacy = presentAttemptSummary({ id: 'att-0', score: 1, snapshotData: null, quiz: live });
    assert.equal(legacy.totalQuestions, 2);
  });
});
