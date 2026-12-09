import { HttpError } from '../../../utils/http.util';
import { BloomLevel, QuizGenRequest } from '../ai.types';
import {
  MAX_QUESTIONS_COUNT,
  MAX_SOURCE_TEXT_LENGTH,
  MIN_QUESTIONS_COUNT,
  MIN_SOURCE_TEXT_LENGTH,
} from '../ai.config';

/** Bloom levels accepted by POST /api/v1/ai/quiz-gen. */
export const QUIZ_GEN_DIFFICULTIES: readonly BloomLevel[] = ['EASY', 'NORMAL', 'HARD'];

/**
 * Validates and normalizes the body of POST /api/v1/ai/quiz-gen before any quota check or LLM call.
 * The source text is trimmed and the difficulty is upper-cased; the optional courseId is kept as is.
 * @param payload - Raw `payload` object taken from the request body.
 * @returns A normalized QuizGenRequest that is safe to pass to ContentGeneratorModule.
 * @throws HttpError(400) when the payload, source text, question count or difficulty is invalid.
 */
export function validateQuizGenPayload(payload: unknown): QuizGenRequest {
  // 1. The payload must be a plain object
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw HttpError.badRequest('"payload" must be an object.');
  }
  const { sourceText, numberOfQuestions, difficulty, courseId } = payload as Record<string, unknown>;

  // 2. Source text: string whose trimmed length lies within the configured bounds
  if (typeof sourceText !== 'string') {
    throw HttpError.badRequest('"sourceText" must be a string.');
  }
  const trimmedSource = sourceText.trim();
  if (trimmedSource.length < MIN_SOURCE_TEXT_LENGTH || trimmedSource.length > MAX_SOURCE_TEXT_LENGTH) {
    throw HttpError.badRequest(
      `"sourceText" must contain between ${MIN_SOURCE_TEXT_LENGTH} and ${MAX_SOURCE_TEXT_LENGTH} characters.`,
    );
  }

  // 3. Question count: integer within the configured bounds (no coercion from strings)
  if (
    typeof numberOfQuestions !== 'number' ||
    !Number.isInteger(numberOfQuestions) ||
    numberOfQuestions < MIN_QUESTIONS_COUNT ||
    numberOfQuestions > MAX_QUESTIONS_COUNT
  ) {
    throw HttpError.badRequest(
      `"numberOfQuestions" must be an integer between ${MIN_QUESTIONS_COUNT} and ${MAX_QUESTIONS_COUNT}.`,
    );
  }

  // 4. Difficulty: required by the contract, case-insensitive, restricted to the Bloom levels
  const normalizedDifficulty = typeof difficulty === 'string' ? difficulty.trim().toUpperCase() : '';
  if (!QUIZ_GEN_DIFFICULTIES.includes(normalizedDifficulty as BloomLevel)) {
    throw HttpError.badRequest(`"difficulty" must be one of ${QUIZ_GEN_DIFFICULTIES.join(', ')}.`);
  }

  // 5. Optional course scope must be a string when present
  if (courseId !== undefined && courseId !== null && typeof courseId !== 'string') {
    throw HttpError.badRequest('"courseId" must be a string.');
  }

  return {
    sourceText: trimmedSource,
    numberOfQuestions,
    difficulty: normalizedDifficulty as BloomLevel,
    ...(typeof courseId === 'string' && { courseId }),
  };
}
