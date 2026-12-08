/**
 * Unit tests for the single-correct-answer rule (FR-11): every question must have exactly one
 * option marked correct, both in manually authored quizzes (QuizModule create/update) and in
 * AI-generated questions (validateGeneratedContent). Repositories are in-memory doubles.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { QuizModule } from '../../src/modules/content/modules/QuizModule';
import { validateGeneratedContent } from '../../src/modules/ai/utils/aiResponse.util';

const SOURCE = 'Unit tests verify one unit in isolation.';

/** Builds a personal quiz payload whose only question has the given answer flags. */
function quizWithFlags(flags: boolean[]) {
  return {
    title: 'Quiz',
    questions: [{ content: 'Q?', options: flags.map((isAnswer, i) => ({ content: `Option ${i}`, isAnswer })) }],
  } as any;
}

/** QuizModule backed by a repository double that records successful writes. */
function buildModule() {
  const writes: string[] = [];
  const repo = {
    createQuizWithQuestions: async () => { writes.push('create'); return { id: 'q1' }; },
    findQuizOwner: async () => ({ id: 'q1', creatorId: 'author', courseId: null, isPublic: false }),
    updateQuizWithQuestions: async () => { writes.push('update'); return { id: 'q1' }; },
  };
  return { module: new QuizModule(repo as any, {} as any), writes };
}

/** Builds an AI-generated question grounded in SOURCE with the given answer flags. */
function generated(flags: boolean[]) {
  return {
    content: 'What does a unit test verify?',
    difficulty: 'EASY',
    options: flags.map((isAnswer, i) => ({ content: `Option ${i}`, isAnswer })),
    explanation: 'Stated in the text.',
    evidence_quote: 'verify one unit in isolation',
  };
}

const is400 = (e: any) => e.statusCode === 400;

describe('QuizModule enforces exactly one correct option per question', () => {
  for (const [label, flags] of [['no', [false, false, false, false]], ['two', [true, true, false, false]]] as const) {
    test(`createQuiz rejects a question with ${label} correct options`, async () => {
      const { module, writes } = buildModule();
      await assert.rejects(module.createQuiz('author', 'STUDENT', quizWithFlags([...flags])), is400);
      assert.deepEqual(writes, []);
    });

    test(`updateQuiz rejects a question with ${label} correct options`, async () => {
      const { module, writes } = buildModule();
      await assert.rejects(module.updateQuiz('q1', 'author', 'STUDENT', quizWithFlags([...flags])), is400);
      assert.deepEqual(writes, []);
    });
  }

  test('create and update accept a question with exactly one correct option', async () => {
    const { module, writes } = buildModule();
    await module.createQuiz('author', 'STUDENT', quizWithFlags([true, false, false, false]));
    await module.updateQuiz('q1', 'author', 'STUDENT', quizWithFlags([false, true]));
    assert.deepEqual(writes, ['create', 'update']);
  });
});

describe('validateGeneratedContent enforces exactly one correct option', () => {
  test('rejects generated questions with zero or several correct options', () => {
    const report = validateGeneratedContent(
      [generated([false, false, false, false]), generated([true, true, false, false]), generated([true, true, true, false])],
      SOURCE,
    );
    assert.equal(report.validItems.length, 0);
    assert.equal(report.rejectedCount, 3);
    assert.match(report.errors[1], /exactly one correct answer/);
  });

  test('keeps a grounded question with exactly one correct option', () => {
    const report = validateGeneratedContent([generated([false, false, true, false])], SOURCE);
    assert.equal(report.validItems.length, 1);
    assert.equal(report.rejectedCount, 0);
  });
});
