import React from "react";
import { Button } from "../../ui/button";
import { CheckCheck, ListPlus, Trash2, XCircle } from "lucide-react";
import AIDraftCard from "./AIDraftCard";
import type { DraftQuestionsState } from "./useDraftQuestions";
import { QUIZ_COLOR } from "./quiz.types";

interface AIDraftReviewProps {
  draftState: DraftQuestionsState;
  onMergeAccepted: () => void;
  /** Disables bulk actions, e.g. while a new generation is running. */
  disabled?: boolean;
}

/**
 * Human-in-the-loop Draft View: lists AI draft questions for review and
 * provides bulk actions plus the "add accepted to quiz" merge action.
 */
export default function AIDraftReview({ draftState, onMergeAccepted, disabled = false }: AIDraftReviewProps) {
  const { drafts, acceptedCount, setStatus, updateDraft, acceptAllValid, rejectAllPending, clearDrafts } = draftState;
  if (drafts.length === 0) return null;

  const pendingCount = drafts.filter((d) => d.reviewStatus === "pending").length;
  const rejectedCount = drafts.filter((d) => d.reviewStatus === "rejected").length;

  return (
    <section className="space-y-4" data-testid="ai-draft-review">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-6">
        <div>
          <h3 className="text-lg font-bold text-gray-800">Review AI Drafts</h3>
          <p className="text-sm text-gray-500" data-testid="ai-draft-summary">
            {acceptedCount} accepted · {pendingCount} pending · {rejectedCount} rejected
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            data-testid="ai-accept-all-btn"
            size="sm"
            variant="outline"
            onClick={acceptAllValid}
            disabled={disabled || pendingCount === 0}
            className="cursor-pointer"
          >
            <CheckCheck className="w-4 h-4 mr-1" /> Accept all
          </Button>
          <Button
            data-testid="ai-reject-all-btn"
            size="sm"
            variant="outline"
            onClick={rejectAllPending}
            disabled={disabled || pendingCount === 0}
            className="cursor-pointer"
          >
            <XCircle className="w-4 h-4 mr-1" /> Reject all
          </Button>
          <Button
            data-testid="ai-clear-drafts-btn"
            size="sm"
            variant="outline"
            onClick={() => {
              if (window.confirm("Discard all AI drafts?")) clearDrafts();
            }}
            disabled={disabled}
            className="cursor-pointer text-red-600"
          >
            <Trash2 className="w-4 h-4 mr-1" /> Discard
          </Button>
        </div>
      </div>

      {drafts.map((draft, i) => (
        <AIDraftCard
          key={draft.id}
          draft={draft}
          index={i}
          onAccept={() => setStatus(draft.id, "accepted")}
          onReject={() => setStatus(draft.id, "rejected")}
          onRestore={() => setStatus(draft.id, "pending")}
          onUpdate={updateDraft}
        />
      ))}

      <div className="sticky bottom-0 bg-white/95 backdrop-blur py-4 border-t border-gray-100">
        <Button
          data-testid="ai-merge-accepted-btn"
          onClick={onMergeAccepted}
          disabled={disabled || acceptedCount === 0}
          className="h-12 w-full rounded-xl text-white cursor-pointer"
          style={{ backgroundColor: QUIZ_COLOR }}
        >
          <ListPlus className="w-5 h-5 mr-2" />
          Add {acceptedCount} accepted question{acceptedCount === 1 ? "" : "s"} to quiz
        </Button>
      </div>
    </section>
  );
}
