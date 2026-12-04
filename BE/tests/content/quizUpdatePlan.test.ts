/**
 * Unit tests for the minimal-write quiz update diff and its execution in QuizRepository.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ExistingQuestion, planQuizUpdate } from '../../src/modules/content/repositories/quizUpdatePlan';
import { QuizRepository } from '../../src/modules/content/repositories/QuizRepository';
import { QuestionPayload } from '../../src/modules/content/content.types';

/** Builds two stored questions (q1, q2) with two options each. */
function storedQuiz(): ExistingQuestion[] {
  return ['q1', 'q2'].map((id, index) => ({
    id, content: `Stem ${id}`, difficulty: 'NORMAL', explanation: `Why ${id}`, evidenceQuote: `Quote ${id}`,
    defaultPoints: 1, orderIndex: index,
    options: [
      { id: `${id}-a`, content: 'Right', isAnswer: true, orderIndex: 0 },
      { id: `${id}-b`, content: 'Wrong', isAnswer: false, orderIndex: 1 },
    ],
  }));
}

/** Re-sends the stored quiz unchanged, exactly as the editor does. */
function unchangedPayload(): QuestionPayload[] {
  return storedQuiz().map((q) => ({
    id: q.id, content: q.content, difficulty: 'NORMAL', explanation: q.explanation!, evidenceQuote: q.evidenceQuote!,
    defaultPoints: q.defaultPoints, options: q.options.map(({ id, content, isAnswer }) => ({ id, content, isAnswer })),
  }));
}

/** Deterministic ID factory for created rows. */
function idFactory() {
  let n = 0;
  return () => `new-${++n}`;
}

describe('planQuizUpdate', () => {
  test('an unchanged quiz produces no write operation', () => {
    const plan = planQuizUpdate(storedQuiz(), unchangedPayload());
    assert.deepEqual(plan, {
      deleteQuestionIds: [], deleteOptionIds: [], updateQuestions: [], updateOptions: [], createQuestions: [], createOptions: [],
    });
  });

  test('editing one stem and one answer flag updates exactly those two rows', () => {
    const payload = unchangedPayload();
    payload[0].content = 'Edited stem';
    payload[1].options[0].isAnswer = false;
    payload[1].options[1].isAnswer = true;
    const plan = planQuizUpdate(storedQuiz(), payload);
    assert.deepEqual(plan.updateQuestions.map((q) => [q.id, q.data.content]), [['q1', 'Edited stem']]);
    assert.deepEqual(plan.updateOptions.map((o) => [o.id, o.data.isAnswer]), [['q2-a', false], ['q2-b', true]]);
    assert.equal(plan.createOptions.length + plan.deleteOptionIds.length + plan.deleteQuestionIds.length, 0);
  });

  test('reordering questions updates only their orderIndex', () => {
    const plan = planQuizUpdate(storedQuiz(), unchangedPayload().reverse());
    assert.deepEqual(plan.updateQuestions.map((q) => [q.id, q.data.orderIndex]), [['q2', 0], ['q1', 1]]);
    assert.equal(plan.updateOptions.length, 0);
  });

  test('adds a new question with linked options and deletes an omitted question', () => {
    const payload = [unchangedPayload()[0], {
      content: 'Brand new', difficulty: 'HARD' as const,
      options: [{ content: 'Yes', isAnswer: true }, { content: 'No', isAnswer: false }],
    }];
    const plan = planQuizUpdate(storedQuiz(), payload, idFactory());
    assert.deepEqual(plan.deleteQuestionIds, ['q2']);
    assert.deepEqual(plan.createQuestions.map((q) => [q.id, q.content, q.orderIndex]), [['new-1', 'Brand new', 1]]);
    assert.deepEqual(plan.createOptions.map((o) => [o.questionId, o.content, o.orderIndex]), [['new-1', 'Yes', 0], ['new-1', 'No', 1]]);
  });

  test('removes an omitted option, creates an unknown one and never reuses a foreign option ID', () => {
    const payload = unchangedPayload();
    payload[0].options = [payload[0].options[0], { id: 'q2-b', content: 'Stolen ID', isAnswer: false }];
    const plan = planQuizUpdate(storedQuiz(), payload, idFactory());
    assert.deepEqual(plan.deleteOptionIds, ['q1-b']);
    assert.deepEqual(plan.createOptions.map((o) => [o.id, o.questionId, o.content]), [['new-1', 'q1', 'Stolen ID']]);
    assert.equal(plan.updateOptions.length, 0);
  });
});

describe('QuizRepository.updateQuizWithQuestions round trips', () => {
  /** Fake Prisma client recording every delegate call made inside the transaction. */
  function fakeDb(stored: ExistingQuestion[]) {
    const calls: string[] = [];
    const delegate = (model: string, results: Record<string, unknown> = {}) => new Proxy({}, {
      get: (_t, method: string) => async (args: unknown) => {
        calls.push(`${model}.${method}`);
        return results[method] ?? args;
      },
    });
    const tx = {
      quiz: delegate('quiz', { findUniqueOrThrow: { id: 'quiz-1' } }),
      question: delegate('question', { findMany: stored }),
      option: delegate('option'),
    };
    let options: unknown;
    const db = { $transaction: async (fn: (t: unknown) => unknown, opts: unknown) => { options = opts; return fn(tx); } };
    return { db, calls, getOptions: () => options };
  }

  test('an unchanged save issues 3 calls inside a transaction with a 15 s timeout', async () => {
    const repo = new QuizRepository();
    const fake = fakeDb(storedQuiz());
    (repo as any).db = fake.db;
    await repo.updateQuizWithQuestions('quiz-1', { title: 'Quiz', questions: unchangedPayload() });
    assert.deepEqual(fake.calls, ['quiz.update', 'question.findMany', 'quiz.findUniqueOrThrow']);
    assert.deepEqual(fake.getOptions(), { timeout: 15_000 });
  });

  test('mixed edits are batched: one deleteMany per table and one createMany per table', async () => {
    const repo = new QuizRepository();
    const fake = fakeDb(storedQuiz());
    (repo as any).db = fake.db;
    const payload = unchangedPayload().slice(0, 1);
    payload[0].options.pop();
    payload.push({ content: 'New', options: [{ content: 'A', isAnswer: true }, { content: 'B', isAnswer: false }] });
    await repo.updateQuizWithQuestions('quiz-1', { title: 'Quiz', questions: payload });
    assert.deepEqual(fake.calls, [
      'quiz.update', 'question.findMany', 'question.deleteMany', 'option.deleteMany',
      'question.createMany', 'option.createMany', 'quiz.findUniqueOrThrow',
    ]);
  });
});
