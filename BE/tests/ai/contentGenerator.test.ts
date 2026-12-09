/**
 * Unit tests for ContentGeneratorModule: 3-tier fallback, grounding validation and distractors.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { ContentGeneratorModule } from '../../src/modules/ai/modules/ContentGeneratorModule';
import { UsageAndLogModule } from '../../src/modules/ai/modules/UsageAndLogModule';
import { GenerationBatch } from '../../src/modules/ai/ai.types';
import { MAX_QUESTIONS_PER_BATCH, RETRY_CONTEXT_WORDS } from '../../src/modules/ai/ai.config';
import { planMicroBatches } from '../../src/modules/ai/modules/contentGenerator.helpers';
import { FakeGeminiClient, FakeJudge, FakeUsageRepository, ScriptedCall, question } from './testDoubles';

const SOURCE = 'Photosynthesis converts light energy into chemical energy. Chlorophyll absorbs mostly blue and red light.';

/** Wires the module with in-memory doubles. */
function setup(script: ScriptedCall[]) {
  const gemini = new FakeGeminiClient(script);
  const repo = new FakeUsageRepository();
  const judge = new FakeJudge();
  const usage = new UsageAndLogModule(repo as any);
  const module = new ContentGeneratorModule(gemini as any, repo as any, judge as any, usage);
  return { module, gemini, repo, judge };
}

/** Builds a one-chunk batch over the given text. */
function batchOf(text: string, questionCount = 2): GenerationBatch {
  return { batchIndex: 0, chunk: { index: 0, text, wordCount: text.split(' ').length }, questionCount, difficulty: 'NORMAL', subBatchIndex: 1, subBatchTotal: 1 };
}

const farDeadline = () => Date.now() + 30_000;

describe('callWithFallback', () => {
  test('Tier 1 success keeps grounded questions and counts hallucinated ones as rejected', async () => {
    const llm = JSON.stringify([question('converts light energy into chemical energy'), question('invented sentence not in source')]);
    const { module, gemini } = setup([llm]);
    const result = await module.callWithFallback(batchOf(SOURCE), farDeadline());

    assert.equal(result.source, 'LLM_PRIMARY');
    assert.equal(result.questions.length, 1);
    assert.equal(result.questions[0].source, 'LLM_PRIMARY');
    assert.equal(result.rejectedCount, 1);
    assert.equal(gemini.calls.length, 1);
  });

  test('accepts markdown-fenced and wrapped JSON', async () => {
    const llm = '```json\n{"questions": [' + JSON.stringify(question('Chlorophyll absorbs mostly blue')) + ',]}\n```';
    const { module } = setup([llm]);
    const result = await module.callWithFallback(batchOf(SOURCE), farDeadline());
    assert.equal(result.source, 'LLM_PRIMARY');
    assert.equal(result.questions.length, 1);
  });

  test('falls back to Tier 2 with a compressed context when Tier 1 times out', async () => {
    const longText = Array.from({ length: 300 }, (_, i) => `Sentence number ${i} explains topic ${i} in detail.`).join(' ');
    const llm = JSON.stringify([question('Sentence number 0 explains topic 0')]);
    const { module, gemini, repo } = setup([new Error('AI Request Timeout: Gemini model did not respond'), llm]);
    const result = await module.callWithFallback(batchOf(longText), farDeadline());

    assert.equal(result.source, 'LLM_RETRY');
    assert.equal(result.questions[0].source, 'LLM_RETRY');
    assert.equal(gemini.calls.length, 2);
    const retryWords = gemini.calls[1].prompt.match(/"([^"]*)"/)![1].split(' ').length;
    assert.ok(retryWords <= RETRY_CONTEXT_WORDS, `retry context has ${retryWords} words`);
    assert.ok(gemini.calls[1].prompt.length < gemini.calls[0].prompt.length);
    assert.equal(repo.logs.length, 0);
  });

  test('moves to Tier 2 when every Tier 1 question fails grounding', async () => {
    const bad = JSON.stringify([question('totally made up evidence')]);
    const good = JSON.stringify([question('Chlorophyll absorbs mostly blue and red light')]);
    const { module } = setup([bad, good]);
    const result = await module.callWithFallback(batchOf(SOURCE), farDeadline());
    assert.equal(result.source, 'LLM_RETRY');
    assert.equal(result.rejectedCount, 1);
    assert.equal(result.inputTokenCount, 200);
  });

  test('serves Tier 3 FALLBACK_CACHE questions when both LLM tiers fail', async () => {
    const { module } = setup([new Error('network down'), 'not json at all']);
    const result = await module.callWithFallback(batchOf(SOURCE, 3), farDeadline());
    assert.equal(result.source, 'FALLBACK_CACHE');
    assert.equal(result.questions.length, 3);
    assert.ok(result.questions.every((q) => q.source === 'FALLBACK_CACHE'));
    assert.ok(result.questions.every((q) => SOURCE.toLowerCase().includes(q.evidence_quote.toLowerCase())));
  });

  test('skips LLM tiers entirely when the remaining budget is too short', async () => {
    const { module, gemini } = setup([]);
    const result = await module.callWithFallback(batchOf(SOURCE), Date.now() + 500);
    assert.equal(result.source, 'FALLBACK_CACHE');
    assert.equal(gemini.calls.length, 0);
  });

  test('caps each tier call at the remaining budget', async () => {
    const { module, gemini } = setup([JSON.stringify([question('Photosynthesis converts light energy')])]);
    await module.callWithFallback(batchOf(SOURCE), Date.now() + 8_000);
    assert.ok(gemini.calls[0].timeoutMs <= 8_000);
  });
});

describe('generateQuiz', () => {
  test('aggregates grounded questions, rejections, fallback flag and telemetry', async () => {
    const llm = JSON.stringify([question('Photosynthesis converts light energy'), question('an entirely hallucinated quote')]);
    const { module, repo, judge } = setup([llm]);
    const result = await module.generateQuiz('user-1', { sourceText: SOURCE, numberOfQuestions: 2, difficulty: 'NORMAL' });

    assert.equal(result.generatedCount, 1);
    assert.equal(result.rejectedCount, 1);
    assert.equal(result.usedFallback, false);
    assert.equal(repo.logs[0].actionType, 'QUIZ_GEN');
    assert.equal(repo.logs[0].generationSource, 'LLM_PRIMARY');
    assert.equal(judge.calls.length, 1);
  });

  test('flags usedFallback and logs the weakest tier when Tier 3 is used', async () => {
    const { module, repo } = setup([new Error('boom'), new Error('boom again')]);
    const result = await module.generateQuiz('user-1', { sourceText: SOURCE, numberOfQuestions: 2, difficulty: 'EASY' });
    assert.equal(result.usedFallback, true);
    assert.equal(result.generatedCount, 2);
    assert.equal(repo.logs[0].generationSource, 'FALLBACK_CACHE');
  });
});

describe('generateDistractors', () => {
  const payload = { question: 'Which pigment absorbs light?', correctAnswer: 'Chlorophyll' };

  test('returns filtered distractors, logs DISTRACTOR_GEN and consumes quota', async () => {
    const llm = JSON.stringify({
      distractors: ['Carotene', 'chlorophyll.', 'All of the above', 'Tất cả các đáp án trên', 'Xanthophyll', 'carotene', 'Phycocyanin'],
    });
    const { module, repo, gemini } = setup([llm]);
    const result = await module.generateDistractors('user-1', payload);

    assert.deepEqual(result, { distractors: ['Carotene', 'Xanthophyll', 'Phycocyanin'], source: 'LLM_PRIMARY' });
    assert.equal(gemini.calls[0].timeoutMs, 20_000);
    assert.equal(repo.logs[0].actionType, 'DISTRACTOR_GEN');
    assert.equal(repo.logs[0].isSuccess, true);
    assert.deepEqual(repo.increments, [{ userId: 'user-1', tokens: 150 }]);
  });

  test('records a failed log without consuming quota and rethrows on LLM error', async () => {
    const { module, repo } = setup([new Error('AI Request Timeout: Gemini model did not respond')]);
    await assert.rejects(module.generateDistractors('user-1', payload), /Timeout/);
    assert.equal(repo.logs[0].isSuccess, false);
    assert.equal(repo.increments.length, 0);
  });

  test('rejects when only generic or duplicate options are produced', async () => {
    const { module } = setup([JSON.stringify({ distractors: ['None of the above', 'Không có đáp án nào đúng', 'Chlorophyll'] })]);
    await assert.rejects(module.generateDistractors('user-1', payload), /No usable distractors/);
  });

  test('returns 400 before touching quota or Gemini when input is invalid', async () => {
    const { module, gemini, repo } = setup([]);
    await assert.rejects(module.generateDistractors('user-1', { question: ' ', correctAnswer: 'x' }), (e: any) => e.statusCode === 400);
    assert.equal(gemini.calls.length, 0);
    assert.equal(repo.quotas.size, 0);
  });

  test('blocks the call with 429 when the daily limit is reached', async () => {
    const { module, repo, gemini } = setup([]);
    (await repo.createDefaultQuota('user-1')).requestsUsedToday = 50;
    await assert.rejects(module.generateDistractors('user-1', payload), (e: any) => e.statusCode === 429);
    assert.equal(gemini.calls.length, 0);
  });
});

describe('generateQuiz quota', () => {
  const request = { sourceText: SOURCE, numberOfQuestions: 2, difficulty: 'NORMAL' as const };

  test('charges one request and all tokens when an LLM tier produced questions', async () => {
    const { module, repo } = setup([JSON.stringify([question('Photosynthesis converts light energy')])]);
    await module.generateQuiz('user-1', request);
    assert.deepEqual(repo.increments, [{ userId: 'user-1', tokens: 150 }]);
  });

  test('does not charge quota when only Tier 3 fallback questions were served', async () => {
    const { module, repo } = setup([new Error('boom'), new Error('boom again')]);
    const result = await module.generateQuiz('user-1', request);
    assert.equal(result.generatedCount, 2);
    assert.equal(repo.increments.length, 0);
  });

  test('rejects with 429 before calling Gemini when the daily limit is reached', async () => {
    const { module, repo, gemini } = setup([]);
    (await repo.createDefaultQuota('user-1')).requestsUsedToday = 50;
    await assert.rejects(module.generateQuiz('user-1', request), (e: any) => e.statusCode === 429);
    assert.equal(gemini.calls.length, 0);
    assert.equal(repo.logs.length, 0);
  });

  test('rejects with 403 when the account is blocked', async () => {
    const { module, repo } = setup([]);
    (await repo.createDefaultQuota('user-1')).isBlocked = true;
    await assert.rejects(module.generateQuiz('user-1', request), (e: any) => e.statusCode === 403);
  });
});

describe('planMicroBatches', () => {
  const chunk = (i: number) => ({ index: i, text: `Chunk ${i}.`, wordCount: 2 });
  const plan = (chunks: number, total: number) =>
    planMicroBatches(Array.from({ length: chunks }, (_, i) => chunk(i)), total, 'NORMAL');

  test('splits a single short chunk into several batches of at most 5 questions', () => {
    const batches = plan(1, 10);
    assert.deepEqual(batches.map((b) => b.questionCount), [5, 5]);
    assert.ok(batches.every((b) => b.chunk.index === 0));
    assert.deepEqual(batches.map((b) => b.batchIndex), [0, 1]);
  });

  test('sizes split batches evenly and always sums to the requested count', () => {
    assert.deepEqual(plan(1, 12).map((b) => b.questionCount), [4, 4, 4]);
    for (const [chunks, total] of [[1, 1], [1, 23], [2, 11], [3, 7], [4, 2], [3, 40]]) {
      const batches = plan(chunks, total);
      assert.equal(batches.reduce((s, b) => s + b.questionCount, 0), total, `${chunks} chunks / ${total} questions`);
      assert.ok(batches.every((b) => b.questionCount >= 1 && b.questionCount <= MAX_QUESTIONS_PER_BATCH));
      assert.equal(new Set(batches.map((b) => b.batchIndex)).size, batches.length);
    }
  });

  test('keeps one batch per chunk when the request fits and skips empty chunks', () => {
    assert.deepEqual(plan(3, 7).map((b) => [b.chunk.index, b.questionCount]), [[0, 3], [1, 2], [2, 2]]);
    assert.deepEqual(plan(4, 2).map((b) => b.chunk.index), [0, 1]);
    assert.deepEqual(plan(0, 5), []);
    assert.deepEqual(plan(2, 0), []);
  });

  test('generateQuiz issues one LLM call per split batch on a short text', async () => {
    const topics = ['energy', 'pigment', 'chlorophyll', 'light', 'colour', 'plant', 'leaf', 'stroma', 'oxygen', 'glucose', 'water', 'carbon'];
    const llm = (offset: number) => JSON.stringify(Array.from({ length: 5 }, (_, i) => ({
      ...question('Photosynthesis converts light energy'),
      content: `Explain ${topics[offset + i]}?`,
    })));
    const { module, gemini } = setup([llm(0), llm(5)]);
    const result = await module.generateQuiz('user-1', { sourceText: SOURCE, numberOfQuestions: 10, difficulty: 'NORMAL' });
    assert.equal(gemini.calls.length, 2);
    assert.equal(result.generatedCount, 10);
  });
});
