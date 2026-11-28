/**
 * Unit tests for AttemptAnalysisModule reading the Immutable Snapshot (with legacy fallback).
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { AttemptAnalysisModule } from '../../src/modules/ai/modules/AttemptAnalysisModule';
import { buildQuizSnapshot, parseQuizSnapshot } from '../../src/modules/content/quiz.snapshot';
import { FakeGeminiClient, FakeUsageRepository } from './testDoubles';

/** The quiz as it was when the learner submitted (frozen into the snapshot). */
const ORIGINAL_QUIZ = {
  id: 'quiz-1',
  title: 'Photosynthesis',
  passingScore: 50,
  courseId: 'course-1',
  questions: [1, 2, 3, 4].map((n) => ({
    id: `q${n}`,
    content: `Original question ${n}`,
    questionType: 'SINGLE_CHOICE',
    difficulty: 'NORMAL',
    explanation: `Original explanation ${n}`,
    evidenceQuote: `Original quote ${n}`,
    orderIndex: n,
    options: [
      { id: `q${n}-a`, content: `Right ${n}`, isAnswer: true, orderIndex: 0 },
      { id: `q${n}-b`, content: `Wrong ${n}`, isAnswer: false, orderIndex: 1 },
    ],
  })),
};

/** The same quiz after the instructor edited every question. */
const EDITED_QUIZ = {
  ...ORIGINAL_QUIZ,
  questions: ORIGINAL_QUIZ.questions.map((q) => ({ ...q, content: q.content.replace('Original', 'Edited') })),
};

/** q1 and q2 answered wrong, q3 and q4 right. */
const RESULTS = ['q1', 'q2', 'q3', 'q4'].map((id, i) => ({
  questionId: id, selectedOptionId: i < 2 ? `${id}-b` : `${id}-a`, isCorrect: i >= 2,
}));

/** Wires the module with an attempt that has (or lacks) a snapshot and a failing LLM. */
function setup(snapshotData: unknown, llmScript: (string | Error)[] = [new Error('AI Request Timeout')]) {
  const attempt = {
    id: 'att-1', userId: 'user-1', quizId: 'quiz-1', snapshotData, aiAnalysisJson: null,
    quiz: { id: 'quiz-1', title: 'Photosynthesis', passingScore: 50, courseId: 'course-1' }, results: RESULTS,
  };
  const quizLookups: string[] = [];
  const submissionRepo = { findAttemptById: async () => attempt, saveAiAnalysis: async () => undefined };
  const quizRepo = { findQuizById: async (id: string) => { quizLookups.push(id); return EDITED_QUIZ; } };
  const documentRepo = {
    findDocumentsByCourseId: async () => [{ id: 'doc-1', title: 'Light reactions' }],
    findExistingDocumentIds: async (ids: string[]) => ids,
  };
  const deckRepo = { findDecksByCourseId: async () => [], findExistingDeckIds: async (ids: string[]) => ids };
  const module = new AttemptAnalysisModule(
    submissionRepo as any, quizRepo as any, documentRepo as any, deckRepo as any,
    new FakeUsageRepository() as any, new FakeGeminiClient(llmScript) as any,
  );
  return { module, quizLookups };
}

describe('AttemptAnalysisModule context source', () => {
  test('builds the fallback from the snapshot, never the edited live quiz', async () => {
    const { module, quizLookups } = setup(buildQuizSnapshot(ORIGINAL_QUIZ));
    const result = await module.analyzeAttempt('user-1', { attemptId: 'att-1' });

    assert.equal(quizLookups.length, 0);
    assert.equal(result.source, 'FALLBACK_CACHE');
    assert.deepEqual(result.practiceQuestions.map((q) => q.content), ['Original question 1', 'Original question 2', 'Original question 3']);
    assert.equal(result.practiceQuestions[0].evidence_quote, 'Original quote 1');
  });

  test('legacy attempts without a snapshot fall back to the live quiz', async () => {
    const { module, quizLookups } = setup(null);
    const result = await module.analyzeAttempt('user-1', { attemptId: 'att-1' });
    assert.deepEqual(quizLookups, ['quiz-1']);
    assert.equal(result.practiceQuestions[0].content, 'Edited question 1');
  });

  test('grounds LLM practice questions against the snapshot mistakes text and tops up to 3', async () => {
    const llm = JSON.stringify({
      knowledge_gaps: [{ concept: 'Light', description: 'Confuses light reactions', relatedMaterialIds: ['doc-1', 'ghost-id'] }],
      practiceQuestions: [
        { content: 'P1', difficulty: 'NORMAL', options: [{ content: 'a', isAnswer: true }, { content: 'b', isAnswer: false }], explanation: 'e', evidence_quote: 'Original quote 1' },
        { content: 'P2', difficulty: 'NORMAL', options: [{ content: 'a', isAnswer: true }, { content: 'b', isAnswer: false }], explanation: 'e', evidence_quote: 'Edited question 1' },
      ],
    });
    const { module } = setup(buildQuizSnapshot(ORIGINAL_QUIZ), [llm]);
    const result = await module.analyzeAttempt('user-1', { attemptId: 'att-1' });

    assert.equal(result.source, 'LLM_PRIMARY');
    assert.deepEqual(result.knowledge_gaps[0].relatedMaterials, [{ id: 'doc-1', kind: 'DOCUMENT', title: 'Light reactions' }]);
    assert.deepEqual(result.practiceQuestions.map((q) => q.source), ['LLM_PRIMARY', 'FALLBACK_CACHE', 'FALLBACK_CACHE']);
    assert.equal(result.practiceQuestions[1].content, 'Original question 1');
  });
});

describe('parseQuizSnapshot', () => {
  test('round-trips a snapshot built at submission time', () => {
    const snapshot = buildQuizSnapshot(ORIGINAL_QUIZ);
    assert.deepEqual(parseQuizSnapshot(JSON.parse(JSON.stringify(snapshot))), snapshot);
  });

  test('rejects missing or malformed payloads', () => {
    assert.equal(parseQuizSnapshot(null), null);
    assert.equal(parseQuizSnapshot([]), null);
    assert.equal(parseQuizSnapshot({ version: 1, title: 'x' }), null);
    assert.equal(parseQuizSnapshot({ version: 1, title: 'x', questions: [{ id: 'q', text: 't', options: [{ id: 'o' }] }] }), null);
  });
});
