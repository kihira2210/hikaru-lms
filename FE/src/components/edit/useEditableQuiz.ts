import { useCallback, useEffect, useRef, useState } from "react";
import { contentApi } from "../../services/contentApi";
import type { QuizDto, QuizMetaPayload } from "../../types/content";
import {
  collectPersistedIds,
  mapQuestionsToQuizPayload,
  mapQuizDtoToQuestions,
  toErrorMessage,
} from "../create/quiz/quizApiMappers";
import type { Question } from "../create/quiz/quiz.types";

/** Snapshot of the editable fields, used for unsaved-change detection. */
interface EditableSnapshot {
  title: string;
  isPublic: boolean;
  questions: Question[];
}

/**
 * Extracts the quiz-level metadata that must be sent back unchanged on update
 * (PUT replaces description/courseId/subject, so omitting them would clear them).
 * @param dto - Quiz as loaded from the backend.
 * @returns Metadata without `title` (the title is edited separately).
 */
const toPreservedMeta = (dto: QuizDto): Omit<QuizMetaPayload, "title"> => ({
  description: dto.description ?? undefined,
  courseId: dto.courseId ?? undefined,
  subject: dto.subject ?? undefined,
  timeLimitMinutes: dto.timeLimitMinutes,
  passingScore: dto.passingScore,
});

/** Serializes a snapshot for cheap deep comparison. */
const serialize = (snapshot: EditableSnapshot) => JSON.stringify(snapshot);

/**
 * Loads a quiz from the Content Service and exposes edit state plus save/delete actions.
 * Persisted question/option IDs are remembered so that saving updates rows in place
 * (keeping historical attempt results linked) while new rows get inserted.
 * @param contentId - ID of the quiz to edit.
 * @returns Editable state, status flags and the `save` / `remove` / `reload` actions.
 */
export function useEditableQuiz(contentId: string) {
  const [title, setTitle] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const persistedIdsRef = useRef<Set<string>>(new Set());
  const metaRef = useRef<Omit<QuizMetaPayload, "title">>({});
  const initialRef = useRef<string | null>(null);

  /** Applies a backend quiz to the editor state and resets the change baseline. */
  const applyDto = useCallback((dto: QuizDto) => {
    const mapped = mapQuizDtoToQuestions(dto);
    persistedIdsRef.current = collectPersistedIds(dto);
    metaRef.current = toPreservedMeta(dto);
    initialRef.current = serialize({ title: dto.title, isPublic: dto.isPublic, questions: mapped });
    setTitle(dto.title);
    setIsPublic(dto.isPublic);
    setQuestions(mapped);
  }, []);

  /** Fetches the quiz (answer keys are included because the editor is the owner). */
  const reload = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      applyDto(await contentApi.getQuizById(contentId));
    } catch (err) {
      console.error("Failed to load quiz", err);
      setLoadError(toErrorMessage(err, "Failed to load quiz."));
    } finally {
      setIsLoading(false);
    }
  }, [contentId, applyDto]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** True when the title or any question differs from the last loaded/saved state. */
  const hasUnsavedChanges = useCallback(
    () => initialRef.current !== null && initialRef.current !== serialize({ title, isPublic, questions }),
    [title, isPublic, questions]
  );

  /**
   * Sends the full quiz to PUT /content/quiz/:id.
   * @returns True when the backend accepted the update.
   */
  const save = useCallback(async (): Promise<boolean> => {
    setIsSaving(true);
    setSaveError(null);
    try {
      // 1. Keep real DB IDs, strip temporary client UUIDs
      const payload = mapQuestionsToQuizPayload(
        { ...metaRef.current, title, isPublic },
        questions,
        persistedIdsRef.current
      );
      // 2. Re-sync from the response so newly inserted rows get their DB IDs
      applyDto(await contentApi.updateQuiz(contentId, payload));
      return true;
    } catch (err) {
      console.error("Failed to update quiz", err);
      setSaveError(toErrorMessage(err, "Failed to save quiz. Please try again."));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [contentId, title, isPublic, questions, applyDto]);

  /**
   * Deletes the quiz through DELETE /content/:id.
   * @returns True when the quiz was deleted.
   */
  const remove = useCallback(async (): Promise<boolean> => {
    setIsSaving(true);
    setSaveError(null);
    try {
      await contentApi.deleteContent(contentId);
      initialRef.current = null; // Nothing left to protect from navigation
      return true;
    } catch (err) {
      console.error("Failed to delete quiz", err);
      setSaveError(toErrorMessage(err, "Failed to delete quiz. Please try again."));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [contentId]);

  return {
    title,
    setTitle,
    isPublic,
    setIsPublic,
    /** Course the quiz belongs to (helper text of the visibility switch). */
    courseId: metaRef.current.courseId ?? null,
    questions,
    setQuestions,
    isLoading,
    loadError,
    isSaving,
    saveError,
    hasUnsavedChanges,
    reload,
    save,
    remove,
  };
}
