import { useCallback, useEffect, useState } from "react";
import { contentApi } from "../../../services/contentApi";
import type { QuizDto } from "../../../types/content";
import type { Question } from "../../create/quiz/quiz.types";
import { mapQuizDtoToQuestions, toErrorMessage } from "../../create/quiz/quizApiMappers";

/** Quiz data needed by the quiz-taking view. */
export interface LoadedQuiz {
  id: string;
  title: string;
  description: string | null;
  questions: Question[];
  creatorId: string;
  courseId: string | null;
  /** Backend edit permission of the caller (see `canEditContent`). */
  canEdit?: boolean;
}

/**
 * Maps a backend quiz into the view model. Answer keys are never used by the
 * view before submission; correctness always comes from the graded attempt.
 * @param dto - Quiz returned by GET /content/quiz/:id.
 */
const toLoadedQuiz = (dto: QuizDto): LoadedQuiz => ({
  id: dto.id,
  title: dto.title,
  description: dto.description,
  questions: mapQuizDtoToQuestions(dto),
  creatorId: dto.creatorId,
  courseId: dto.courseId,
  canEdit: dto.canEdit,
});

/**
 * Loads a quiz for taking through GET /content/quiz/:id.
 * @param contentId - Quiz ID.
 * @returns The loaded quiz, loading/error state and a `reload` action.
 */
export function useQuizLoader(contentId: string) {
  const [quiz, setQuiz] = useState<LoadedQuiz | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Fetches the quiz, replacing any previous load error. */
  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setQuiz(toLoadedQuiz(await contentApi.getQuizById(contentId)));
    } catch (err) {
      console.error("Failed to load quiz", err);
      setQuiz(null);
      setError(toErrorMessage(err, "Failed to load quiz."));
    } finally {
      setIsLoading(false);
    }
  }, [contentId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { quiz, isLoading, error, reload };
}
