import { useCallback, useMemo, useState } from "react";
import type { GeneratedQuestion } from "../../../services/apiClient";
import { mapDraftToQuestion, mapGeneratedToDraft, validateQuestion } from "./quizMappers";
import { DraftQuestion, DraftReviewStatus, Question } from "./quiz.types";

/**
 * Holds AI-generated draft questions and their human-in-the-loop review state.
 * Drafts never touch the main quiz state until `takeAccepted` is called.
 */
export function useDraftQuestions() {
  const [drafts, setDrafts] = useState<DraftQuestion[]>([]);

  /**
   * Appends freshly generated questions as pending drafts (existing drafts are kept).
   * @param generated - Questions returned by POST /ai/quiz-gen.
   */
  const addGenerated = useCallback((generated: GeneratedQuestion[]) => {
    setDrafts((prev) => [...prev, ...generated.map(mapGeneratedToDraft)]);
  }, []);

  /**
   * Sets the review status of one draft. Invalid drafts cannot be accepted.
   * @param id - Draft ID.
   * @param status - New review status.
   */
  const setStatus = useCallback((id: string, status: DraftReviewStatus) => {
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        if (status === "accepted" && !validateQuestion(d)) return d;
        return { ...d, reviewStatus: status };
      })
    );
  }, []);

  /**
   * Replaces the editable content of a draft and moves it back to "pending",
   * so every edit must be re-approved by the instructor.
   * @param updated - The edited question.
   */
  const updateDraft = useCallback((updated: Question) => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === updated.id ? { ...d, ...updated, reviewStatus: "pending" } : d
      )
    );
  }, []);

  /** Accepts every valid, non-rejected draft. */
  const acceptAllValid = useCallback(() => {
    setDrafts((prev) =>
      prev.map((d) =>
        d.reviewStatus === "pending" && validateQuestion(d)
          ? { ...d, reviewStatus: "accepted" }
          : d
      )
    );
  }, []);

  /** Rejects every draft that is still pending. */
  const rejectAllPending = useCallback(() => {
    setDrafts((prev) =>
      prev.map((d) => (d.reviewStatus === "pending" ? { ...d, reviewStatus: "rejected" } : d))
    );
  }, []);

  /** Removes all drafts. */
  const clearDrafts = useCallback(() => setDrafts([]), []);

  const acceptedCount = useMemo(
    () => drafts.filter((d) => d.reviewStatus === "accepted").length,
    [drafts]
  );

  /**
   * Returns accepted drafts as plain questions and removes accepted and rejected
   * drafts from the review list (pending drafts stay for later review).
   * @returns Accepted questions ready to be merged into the quiz.
   */
  const takeAccepted = useCallback((): Question[] => {
    const accepted = drafts
      .filter((d) => d.reviewStatus === "accepted")
      .map(mapDraftToQuestion);
    setDrafts((prev) => prev.filter((d) => d.reviewStatus === "pending"));
    return accepted;
  }, [drafts]);

  return {
    drafts,
    acceptedCount,
    addGenerated,
    setStatus,
    updateDraft,
    acceptAllValid,
    rejectAllPending,
    clearDrafts,
    takeAccepted,
  };
}

export type DraftQuestionsState = ReturnType<typeof useDraftQuestions>;
