import type { AttemptDetailDto, AttemptSummaryDto, SubmittedAttemptDto } from "../types/content";

/** Server-graded outcome of one question. */
export interface QuestionResult {
  correct: boolean;
  selectedOptionId: string | null;
  /** Correct option from the attempt answer key; null when the key could not be loaded. */
  correctOptionId: string | null;
}

/** Server-graded outcome of a whole quiz attempt. */
export interface QuizResults {
  attemptId: string;
  correctCount: number;
  total: number;
  perQuestion: Record<string, QuestionResult>;
}

/**
 * Builds a questionId -> correctOptionId lookup from a detailed attempt.
 * The attempt detail belongs to the learner, so it exposes the answer key
 * that GET /content/quiz/:id hides from students.
 * @param detail - Attempt returned by GET /content/attempts/:id.
 * @returns Correct option ID per question (questions without a key are skipped).
 */
const toAnswerKey = (detail: AttemptDetailDto): Map<string, string> => {
  const key = new Map<string, string>();
  for (const result of detail.results) {
    const correct = result.question.options.find((option) => option.isAnswer);
    if (correct) key.set(result.questionId, correct.id);
  }
  return key;
};

/**
 * Derives the score and per-question correctness from the backend grading result.
 * No client-side grading is performed; the backend is the single source of truth.
 * @param attempt - Persisted attempt returned by POST /content/:id/attempt.
 * @param detail - Optional attempt detail used to reveal the correct option of each question.
 * @returns Score, question count and per-question results keyed by question ID.
 */
export function buildQuizResults(attempt: SubmittedAttemptDto, detail?: AttemptDetailDto | null): QuizResults {
  const answerKey = detail ? toAnswerKey(detail) : new Map<string, string>();
  const perQuestion: Record<string, QuestionResult> = {};

  for (const result of attempt.results) {
    perQuestion[result.questionId] = {
      correct: result.isCorrect,
      selectedOptionId: result.selectedOptionId,
      // A correct answer is its own key even when the detail request failed
      correctOptionId: answerKey.get(result.questionId) ?? (result.isCorrect ? result.selectedOptionId : null),
    };
  }

  return {
    attemptId: attempt.id,
    correctCount: attempt.score,
    total: attempt.results.length,
    perQuestion,
  };
}

/**
 * Percentage score of an attempt summary.
 * @param attempt - Attempt summary from GET /content/attempts/my.
 * @returns Score as an integer percentage (0 when the quiz has no questions).
 */
export const attemptPercent = (attempt: AttemptSummaryDto): number =>
  attempt.totalQuestions > 0 ? Math.round((attempt.score / attempt.totalQuestions) * 100) : 0;

/**
 * Whether an attempt reached the quiz passing score.
 * @param attempt - Attempt summary from GET /content/attempts/my.
 */
export const isAttemptPassed = (attempt: AttemptSummaryDto): boolean =>
  attemptPercent(attempt) >= attempt.passingScore;

export default buildQuizResults;
