import { useCallback, useEffect, useMemo, useState } from "react";
import { contentApi } from "../../../services/contentApi";
import type { AttemptDetailDto, QuizDto } from "../../../types/content";
import type { Question } from "../../create/quiz/quiz.types";
import { mapQuizDtoToQuestions, toErrorMessage } from "../../create/quiz/quizApiMappers";
import { buildQuizResults, type QuizResults } from "../../../utils/quizScoring";
import type { UserAnswers } from "./useQuizSubmission";

/**
 * Loads a past attempt (GET /content/attempts/:id) and derives everything the result view
 * needs. The backend rebuilds questions and the answer key from the Immutable Snapshot,
 * so the view shows the quiz exactly as the learner took it.
 * @param attemptId - Persisted attempt ID.
 * @returns The raw detail, display questions, graded results, the learner's choices and load state.
 */
export function useAttemptDetail(attemptId: string) {
  const [detail, setDetail] = useState<AttemptDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Fetches the attempt detail. */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setDetail(await contentApi.getAttemptById(attemptId));
    } catch (err) {
      console.error("Failed to load attempt result", err);
      setError(toErrorMessage(err, "Failed to load this attempt."));
    } finally {
      setIsLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    void load();
  }, [load]);

  const derived = useMemo(() => {
    if (!detail) return { questions: [] as Question[], results: null as QuizResults | null, userAnswers: {} as UserAnswers };
    // Snapshot questions arrive in QuestionDto shape, so the regular quiz mapper applies
    const questions = mapQuizDtoToQuestions({ questions: detail.results.map((r) => r.question) } as QuizDto);
    const results = buildQuizResults(detail, detail);
    const userAnswers: UserAnswers = {};
    detail.results.forEach((r) => {
      if (r.selectedOptionId) userAnswers[r.questionId] = r.selectedOptionId;
    });
    return { questions, results, userAnswers };
  }, [detail]);

  return { detail, ...derived, isLoading, error, reload: load };
}
