import { useCallback, useState } from "react";
import { contentApi } from "../../../services/contentApi";
import type { AttemptAnswer } from "../../../types/content";
import type { Question } from "../../create/quiz/quiz.types";
import { toErrorMessage } from "../../create/quiz/quizApiMappers";
import { buildQuizResults, type QuizResults } from "../../../utils/quizScoring";

/** Minimum duration of the submit animation, kept from the original UX. */
const MIN_SUBMIT_ANIMATION_MS = 1_500;

/** Selected option ID keyed by question ID (single-choice). */
export type UserAnswers = Record<string, string>;

/**
 * Converts local selections into the backend payload (one entry per question,
 * `null` for unanswered questions so the backend can grade every question).
 * @param questions - Questions of the quiz being taken.
 * @param userAnswers - Selections keyed by question ID.
 * @returns The body of POST /content/:id/attempt.
 */
export const toAttemptAnswers = (questions: Question[], userAnswers: UserAnswers): AttemptAnswer[] =>
  questions.map((q) => ({ questionId: q.id, selectedOptionId: userAnswers[q.id] ?? null }));

/**
 * Handles quiz submission with server-side grading: the attempt is graded and
 * persisted by POST /content/:id/attempt, then the answer key is fetched from
 * GET /content/attempts/:id so the view can highlight the correct options.
 * @param quizId - ID of the quiz being taken.
 * @param questions - Questions of the quiz being taken.
 * @param userAnswers - Selections keyed by question ID.
 * @returns Submission state (results, attemptId, error) plus `submit` and `reset` actions.
 */
export function useQuizSubmission(quizId: string, questions: Question[], userAnswers: UserAnswers) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [results, setResults] = useState<QuizResults | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  /** Submits the answers and derives every result field from the backend response. */
  const submit = useCallback(async () => {
    if (questions.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    const minAnimation = new Promise((resolve) => setTimeout(resolve, MIN_SUBMIT_ANIMATION_MS));
    try {
      // 1. Backend grades and persists the attempt (single source of truth for the score)
      const attempt = await contentApi.submitAttempt(quizId, toAttemptAnswers(questions, userAnswers));

      // 2. Best-effort answer key; grading results stay valid even if this request fails
      const detail = await contentApi.getAttemptById(attempt.id).catch((err) => {
        console.warn("Attempt answer key unavailable; correct options will not be highlighted.", err);
        return null;
      });

      await minAnimation;
      setResults(buildQuizResults(attempt, detail));
    } catch (err) {
      console.error("Failed to submit quiz attempt", err);
      await minAnimation;
      setSubmitError(toErrorMessage(err, "Failed to submit your answers. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  }, [quizId, questions, userAnswers, isSubmitting]);

  /** Clears the submission so the learner can retake the quiz. */
  const reset = useCallback(() => {
    setResults(null);
    setSubmitError(null);
    setIsSubmitting(false);
  }, []);

  return {
    submitted: results !== null,
    isSubmitting,
    results,
    score: results?.correctCount ?? null,
    /** Real attempt ID from the backend; enables the AI analysis immediately. */
    attemptId: results?.attemptId ?? null,
    submitError,
    submit,
    reset,
  };
}
