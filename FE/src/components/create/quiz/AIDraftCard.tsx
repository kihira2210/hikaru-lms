import React, { useState } from "react";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Check, ChevronDown, ChevronUp, Pencil, RotateCcw, X } from "lucide-react";
import QuestionEditor from "./QuestionEditor";
import { validateQuestion } from "./quizMappers";
import { BLOOM_LABELS, DraftQuestion, Question, QUIZ_COLOR } from "./quiz.types";

interface AIDraftCardProps {
  draft: DraftQuestion;
  index: number;
  onAccept: () => void;
  onReject: () => void;
  onRestore: () => void;
  onUpdate: (question: Question) => void;
}

const STATUS_STYLES: Record<DraftQuestion["reviewStatus"], string> = {
  pending: "border-gray-200 bg-white",
  accepted: "border-green-400 bg-green-50/40 ring-1 ring-green-300",
  rejected: "border-gray-200 bg-gray-50 opacity-60",
};

/**
 * Review card for a single AI draft question: shows answers, Bloom/source badges,
 * collapsible evidence quote, and Accept / Edit / Reject actions.
 */
export default function AIDraftCard({ draft, index, onAccept, onReject, onRestore, onUpdate }: AIDraftCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [showEvidence, setShowEvidence] = useState(false);
  const isValid = validateQuestion(draft);
  const isFallback = draft.source === "FALLBACK_CACHE";

  return (
    <div
      data-testid={`ai-draft-card-${index}`}
      data-review-status={draft.reviewStatus}
      className={`p-5 rounded-xl border shadow-sm space-y-4 transition-all ${STATUS_STYLES[draft.reviewStatus]}`}
      style={{ padding: "16px 20px" }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider" style={{ color: QUIZ_COLOR }}>
            Draft {index + 1}
          </span>
          <Badge variant="outline">{BLOOM_LABELS[draft.difficulty]}</Badge>
          <Badge
            variant="outline"
            className={isFallback ? "border-amber-400 text-amber-700 bg-amber-50" : "text-gray-500"}
            title="Generation source"
          >
            {draft.source}
          </Badge>
          {!isValid && <Badge variant="destructive">Needs fixing</Badge>}
        </div>

        <div className="flex gap-2 shrink-0">
          {draft.reviewStatus === "rejected" ? (
            <Button data-testid={`ai-draft-restore-${index}`} size="sm" variant="outline" onClick={onRestore} className="cursor-pointer">
              <RotateCcw className="w-4 h-4 mr-1" /> Restore
            </Button>
          ) : (
            <>
              <Button
                data-testid={`ai-draft-accept-${index}`}
                size="sm"
                onClick={draft.reviewStatus === "accepted" ? onRestore : onAccept}
                disabled={!isValid}
                title={isValid ? undefined : "Fix this question before accepting"}
                className={`cursor-pointer ${
                  draft.reviewStatus === "accepted" ? "bg-green-600 hover:bg-green-700 text-white" : "bg-white border border-green-500 text-green-700 hover:bg-green-50"
                }`}
              >
                <Check className="w-4 h-4 mr-1" />
                {draft.reviewStatus === "accepted" ? "Accepted" : "Accept"}
              </Button>
              <Button
                data-testid={`ai-draft-edit-${index}`}
                size="sm"
                variant="outline"
                onClick={() => setIsEditing((v) => !v)}
                className="cursor-pointer"
              >
                <Pencil className="w-4 h-4 mr-1" /> {isEditing ? "Done" : "Edit"}
              </Button>
              <Button
                data-testid={`ai-draft-reject-${index}`}
                size="sm"
                variant="outline"
                onClick={() => {
                  setIsEditing(false);
                  onReject();
                }}
                className="cursor-pointer text-red-600 border-red-300 hover:bg-red-50"
              >
                <X className="w-4 h-4 mr-1" /> Reject
              </Button>
            </>
          )}
        </div>
      </div>

      {isEditing ? (
        <QuestionEditor
          question={draft}
          onChange={onUpdate}
          showErrors
          testIdPrefix={`ai-draft-editor-${index}`}
        />
      ) : (
        <>
          <p className="text-base font-medium text-gray-800">{draft.text}</p>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {draft.answers.map((a) => (
              <li
                key={a.id}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm border ${
                  a.isCorrect ? "border-green-400 bg-green-50 text-green-800 font-medium" : "border-gray-200 text-gray-700"
                }`}
              >
                {a.isCorrect ? <Check className="w-4 h-4 shrink-0" /> : <span className="w-4 shrink-0" />}
                {a.text}
              </li>
            ))}
          </ul>
        </>
      )}

      <div>
        <button
          data-testid={`ai-draft-evidence-toggle-${index}`}
          onClick={() => setShowEvidence((v) => !v)}
          className="flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-700 cursor-pointer"
        >
          {showEvidence ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          Evidence & explanation
        </button>
        {showEvidence && (
          <div className="mt-2 space-y-2 text-sm">
            <blockquote className="border-l-4 pl-3 italic text-gray-600" style={{ borderColor: QUIZ_COLOR, paddingLeft: "12px" }}>
              “{draft.evidenceQuote}”
            </blockquote>
            {draft.explanation && <p className="text-gray-600">{draft.explanation}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
