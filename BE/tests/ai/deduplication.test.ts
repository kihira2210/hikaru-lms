/**
 * Unit tests for cross-batch deduplication and sub-batch focus partitioning in the quiz prompt.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQuizPrompt, deduplicateQuestions, jaccardSimilarity, normalizeStem, planMicroBatches,
} from '../../src/modules/ai/modules/contentGenerator.helpers';
import { GeneratedQuestion, GenerationBatch } from '../../src/modules/ai/ai.types';
import { validateGeneratedContent } from '../../src/modules/ai/utils/aiResponse.util';
import { ContentGeneratorModule } from '../../src/modules/ai/modules/ContentGeneratorModule';
import { UsageAndLogModule } from '../../src/modules/ai/modules/UsageAndLogModule';
import { FakeGeminiClient, FakeJudge, FakeUsageRepository, question } from './testDoubles';

/** Builds a validated question with the given stem. */
function q(content: string, source: GeneratedQuestion['source'] = 'LLM_PRIMARY'): GeneratedQuestion {
  return { ...question('quote'), content, difficulty: 'NORMAL', source } as GeneratedQuestion;
}

describe('deduplicateQuestions', () => {
  test('removes exact duplicates after normalization (case, punctuation, whitespace)', () => {
    const result = deduplicateQuestions([
      q('What does chlorophyll absorb?'),
      q('  WHAT does   chlorophyll absorb ?!'),
      q('What, does chlorophyll absorb'),
    ]);
    assert.equal(result.questions.length, 1);
    assert.equal(result.duplicateCount, 2);
    assert.equal(result.questions[0].content, 'What does chlorophyll absorb?');
  });

  test('removes near-duplicates whose word-set Jaccard similarity is at least 0.75', () => {
    // 7 shared words out of 8 distinct words -> 0.875
    const a = 'Which pigment absorbs most of the light?';
    const b = 'Which pigment absorbs most of the sunlight light?';
    assert.ok(jaccardSimilarity(new Set(normalizeStem(a).split(' ')), new Set(normalizeStem(b).split(' '))) >= 0.75);
    const result = deduplicateQuestions([q(a), q(b)]);
    assert.deepEqual(result.questions.map((x) => x.content), [a]);
    assert.equal(result.duplicateCount, 1);
  });

  test('keeps clearly different questions and stems just below the threshold', () => {
    // 5 shared words out of 7 distinct words -> 0.714 (< 0.75)
    const result = deduplicateQuestions([
      q('Which statement about energy is correct?'),
      q('Which statement about pigment is correct?'),
      q('Where does the Calvin cycle take place?'),
      q('Diệp lục hấp thụ ánh sáng màu gì?'),
    ]);
    assert.equal(result.questions.length, 4);
    assert.equal(result.duplicateCount, 0);
  });

  test('keeps Vietnamese diacritics so different words are not merged', () => {
    assert.equal(normalizeStem('Bà ba ĐI đâu?'), 'bà ba đi đâu');
  });

  test('exempts templated Tier 3 fallback placeholders', () => {
    const result = deduplicateQuestions([q('[Fallback] Core concept (Question 1)?', 'FALLBACK_CACHE'), q('[Fallback] Core concept (Question 2)?', 'FALLBACK_CACHE')]);
    assert.equal(result.questions.length, 2);
  });
});

describe('sub-batch focus partitioning', () => {
  const chunk = { index: 0, text: 'Photosynthesis converts light energy into chemical energy.', wordCount: 8 };

  test('planMicroBatches tags sub-batches of a split chunk with 1-based index and total', () => {
    const batches = planMicroBatches([chunk], 12, 'NORMAL');
    assert.deepEqual(batches.map((b) => [b.subBatchIndex, b.subBatchTotal]), [[1, 3], [2, 3], [3, 3]]);
    const single = planMicroBatches([chunk, { ...chunk, index: 1 }], 4, 'NORMAL');
    assert.ok(single.every((b) => b.subBatchIndex === 1 && b.subBatchTotal === 1));
  });

  test('prompt carries the section focus only when subBatchTotal > 1', () => {
    const base: GenerationBatch = { batchIndex: 0, chunk, questionCount: 4, difficulty: 'NORMAL', subBatchIndex: 1, subBatchTotal: 1 };
    assert.doesNotMatch(buildQuizPrompt(base, chunk.text), /Focus:/);
    const prompt = buildQuizPrompt({ ...base, subBatchIndex: 2, subBatchTotal: 3 }, chunk.text);
    assert.match(prompt, /part 2 of 3/);
    assert.match(prompt, /section 2 only/);
  });

  test('generateQuiz drops cross-batch duplicates and counts them in rejectedCount', async () => {
    const source = 'Photosynthesis converts light energy into chemical energy.';
    const batch = (stems: string[]) => JSON.stringify(stems.map((content) => ({ ...question('converts light energy'), content })));
    const gemini = new FakeGeminiClient([
      batch(['Explain energy?', 'Explain pigment?', 'Explain light?', 'Explain leaf?', 'Explain water?']),
      batch(['Explain energy?', 'explain PIGMENT', 'Explain oxygen?', 'Explain glucose?', 'Explain carbon?']),
    ]);
    const repo = new FakeUsageRepository();
    const module = new ContentGeneratorModule(gemini as any, repo as any, new FakeJudge() as any, new UsageAndLogModule(repo as any));
    const result = await module.generateQuiz('user-1', { sourceText: source, numberOfQuestions: 10, difficulty: 'NORMAL' });

    assert.match(gemini.calls[1].prompt, /part 2 of 2/);
    assert.equal(result.generatedCount, 8);
    assert.equal(result.duplicateCount, 2);
    assert.equal(result.rejectedCount, 2);
  });
});

describe('validateGeneratedContent difficulty normalization', () => {
  test('accepts lower/mixed-case difficulty labels and rewrites them in canonical upper case', () => {
    const items = [question('Unit tests are fast.', 'normal'), question('Unit tests are fast.', ' Easy '), question('Unit tests are fast.', 'expert')];
    const report = validateGeneratedContent(items, 'Unit tests are fast. They run in isolation.');
    assert.equal(report.validItems.length, 2);
    assert.deepEqual(report.validItems.map((v) => v.difficulty), ['NORMAL', 'EASY']);
    assert.equal(report.rejectedCount, 1);
  });
});
