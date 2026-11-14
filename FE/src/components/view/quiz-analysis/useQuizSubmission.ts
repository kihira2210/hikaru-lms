import { useCallback, useState } from "react";
import { AttemptAnswer, contentApi } from "../../../services/apiClient";
import { computeQuizResults } from "../../../utils/quizScoring";

/** Whether the submitted attempt was persisted in the backend database. */
export type PersistStatus = "idle" | "saving" | "saved" | "unavailable";

/** Minimum duration of the submit animation, kept from the original UX. */
const MIN_SUBMIT_ANIMATION_MS = 1_500;

type UserAnswers = Record<string, string | string[]>;
type QuizResults = ReturnType<typeof computeQuizResults>;

/**
 * Converts local answers into the backend payload (one selected option per question).
 * The backend grades single-answer questions, so only the first selection is sent.
 * @param quiz - Quiz being taken.
 * @param userAnswers - Selections keyed by question ID.
 */
export const toAttemptAnswers = (quiz: any, userAnswers: UserAnswers): AttemptAnswer[] =>
  (quiz?.questions ?? []).map((q: any) => {
    const selection = userAnswers[q.id];
    const first = Array.isArray(selection) ? selection[0] : selection;
    return { questionId: q.id, selectedOptionId: first ?? null };
  });

/** Marks a locally stored quiz as completed (legacy demo progress behavior). */
const markLocalProgressComplete = (quizId: string) => {
  try {
    const existing = localStorage.getItem("quiz_sets");
    if (!existing) return;
    const parsed: any[] = JSON.parse(existing);
    const target = parsed.find((s) => s.id === quizId);
    if (!target) return;
    target.progress = 100;
    localStorage.setItem("quiz_sets", JSON.stringify(parsed));
  } catch (err) {
    console.error("Failed to update local quiz progress", err);
  }
};

/**
 * Handles quiz submission: local scoring for instant feedback plus persisting the
 * attempt via POST /content/:id/attempt so it can later be analyzed by the AI advisor.
 * @param quiz - Quiz being taken.
 * @param userAnswers - Selections keyed by question ID.
 * @returns Submission state plus `submit` and `reset` actions.
 */
export function useQuizSubmission(quiz: any, userAnswers: UserAnswers) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [results, setResults] = useState<QuizResults | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [persistStatus, setPersistStatus] = useState<PersistStatus>("idle");

  /** Grades locally, persists the attempt and waits for the minimum animation time. */
  const submit = useCallback(async () => {
    if (!quiz || isSubmitting) return;
    setIsSubmitting(true);
    setPersistStatus("saving");

    const [persisted] = await Promise.allSettled([
      contentApi.submitAttempt(quiz.id, toAttemptAnswers(quiz, userAnswers)),
      new Promise((resolve) => setTimeout(resolve, MIN_SUBMIT_ANIMATION_MS)),
    ]);

    if (persisted.status === "fulfilled") {
      setAttemptId(persisted.value.id);
      setPersistStatus("saved");
    } else {
      // Local-only quizzes (not in the database) or offline sessions cannot be analyzed.
      console.warn("Attempt was not persisted; AI analysis disabled.", persisted.reason);
      setAttemptId(null);
      setPersistStatus("unavailable");
    }

    try {
      setResults(computeQuizResults(quiz, userAnswers));
      markLocalProgressComplete(quiz.id);
    } catch (err) {
      console.error("Failed to compute quiz results", err);
    }
    setIsSubmitting(false);
  }, [quiz, userAnswers, isSubmitting]);

  /** Clears the submission so the learner can retake the quiz. */
  const reset = useCallback(() => {
    setResults(null);
    setAttemptId(null);
    setPersistStatus("idle");
    setIsSubmitting(false);
  }, []);

  return {
    submitted: results !== null,
    isSubmitting,
    results,
    score: results?.correctCount ?? null,
    attemptId,
    persistStatus,
    submit,
    reset,
  };
}
