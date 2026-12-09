/**
 * Unit tests for the server-side quiz-gen payload guard and the minimum evidence_quote length.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { validateQuizGenPayload } from '../../src/modules/ai/utils/quizGenPayload.util';
import { validateGeneratedContent } from '../../src/modules/ai/utils/aiResponse.util';
import { buildFallbackQuestions } from '../../src/modules/ai/modules/contentGenerator.helpers';
import { MAX_SOURCE_TEXT_LENGTH, MIN_SOURCE_TEXT_LENGTH } from '../../src/modules/ai/ai.config';
import { GenerationBatch } from '../../src/modules/ai/ai.types';
import { question } from './testDoubles';

/** A valid source text of exactly the minimum accepted length. */
const MIN_SOURCE = 'a'.repeat(MIN_SOURCE_TEXT_LENGTH);

/** Builds a payload that is valid unless a field is overridden. */
function payload(overrides: Record<string, unknown> = {}) {
  return { sourceText: MIN_SOURCE, numberOfQuestions: 5, difficulty: 'NORMAL', ...overrides };
}

/** Asserts that the guard rejects the payload with HTTP 400. */
function assertRejected(body: unknown) {
  assert.throws(() => validateQuizGenPayload(body), (e: any) => e.statusCode === 400);
}

describe('validateQuizGenPayload', () => {
  test('rejects question counts outside [1, 20] or not integers', () => {
    for (const numberOfQuestions of [0, -1, 21, 500, 3.5, '5', Number.NaN]) {
      assertRejected(payload({ numberOfQuestions }));
    }
  });

  test('accepts the question count bounds 1 and 20', () => {
    assert.equal(validateQuizGenPayload(payload({ numberOfQuestions: 1 })).numberOfQuestions, 1);
    assert.equal(validateQuizGenPayload(payload({ numberOfQuestions: 20 })).numberOfQuestions, 20);
  });

  test('rejects source texts shorter than 200 or longer than 50,000 trimmed characters', () => {
    assertRejected(payload({ sourceText: 'a'.repeat(MIN_SOURCE_TEXT_LENGTH - 1) }));
    assertRejected(payload({ sourceText: `   ${'a'.repeat(MIN_SOURCE_TEXT_LENGTH - 1)}   ` }));
    assertRejected(payload({ sourceText: 'a'.repeat(MAX_SOURCE_TEXT_LENGTH + 1) }));
    assertRejected(payload({ sourceText: 12345 }));
  });

  test('accepts the source text bounds 200 and 50,000 and trims surrounding whitespace', () => {
    assert.equal(validateQuizGenPayload(payload({ sourceText: `  ${MIN_SOURCE}\n` })).sourceText, MIN_SOURCE);
    const longest = 'b'.repeat(MAX_SOURCE_TEXT_LENGTH);
    assert.equal(validateQuizGenPayload(payload({ sourceText: longest })).sourceText.length, MAX_SOURCE_TEXT_LENGTH);
  });

  test('rejects unknown or missing difficulty levels', () => {
    assertRejected(payload({ difficulty: 'EXTREME' }));
    assertRejected(payload({ difficulty: undefined }));
    assertRejected(payload({ difficulty: 2 }));
  });

  test('normalizes a lowercase difficulty such as " normal "', () => {
    assert.equal(validateQuizGenPayload(payload({ difficulty: ' normal ' })).difficulty, 'NORMAL');
  });

  test('rejects a missing or non-object payload', () => {
    for (const body of [undefined, null, 'text', [payload()]]) assertRejected(body);
  });
});

describe('validateGeneratedContent minimum evidence words', () => {
  const SOURCE = 'REST is stateless, so each request carries its own context. Unit test the module. '
    + 'Khóa chính duy nhất xác định mỗi bộ trong quan hệ.';

  /** Returns the rejection reasons for a single question with the given quote. */
  function check(quote: string) {
    return validateGeneratedContent([question(quote)], SOURCE);
  }

  test('rejects whitespace-only, punctuation-only, 1-word and 2-word quotes', () => {
    for (const quote of ['   ', '.', '?', '...', 'the', 'unit test']) {
      const report = check(quote);
      assert.equal(report.validItems.length, 0, `quote "${quote}" should be rejected`);
      assert.equal(report.rejectedCount, 1);
    }
  });

  test('reports the word-count reason for a short quote that exists in the source', () => {
    assert.match(check('unit test').errors[0], /at least 3 words/);
  });

  test('accepts grounded quotes of 3 or more words in English and Vietnamese', () => {
    assert.equal(check('REST is stateless').validItems.length, 1);
    assert.equal(check('Khóa chính duy nhất').validItems.length, 1);
  });

  test('keeps Tier 3 fallback questions grounded on the first 15 words of the chunk', () => {
    const text = 'Photosynthesis converts light energy into chemical energy inside the chloroplasts of green plant cells every day.';
    const batch: GenerationBatch = {
      batchIndex: 0, chunk: { index: 0, text, wordCount: 16 }, questionCount: 2,
      difficulty: 'NORMAL', subBatchIndex: 1, subBatchTotal: 1,
    };
    assert.equal(validateGeneratedContent(buildFallbackQuestions(batch), text).validItems.length, 2);
  });
});
