import React from "react";
import { Check, X } from "lucide-react";
import type { Question } from "../../create/quiz/quiz.types";
import type { QuestionResult } from "../../../utils/quizScoring";

/** Text and tick color of the correct option after submission. */
const CORRECT_COLOR = "#15803D";

// Inline styles: the pre-built Tailwind bundle lacks the arbitrary/extra color classes needed here
/** Highlight of the correct option after submission. */
const CORRECT_STYLE: React.CSSProperties = { backgroundColor: "#ECFDF5", border: "1px solid #22C55E", color: CORRECT_COLOR };

/** Highlight of the learner's wrong selection after submission. */
const WRONG_STYLE: React.CSSProperties = { backgroundColor: "#FEF2F2", border: "1px solid #F87171" };

interface QuizOptionListProps {
  question: Question;
  selectedOptionId?: string;
  /** Server-graded result; undefined before submission. */
  result?: QuestionResult;
  onSelect: (optionId: string) => void;
}

/**
 * Single-choice answer buttons of the active question. After submission the
 * correct option (from the attempt answer key) and a wrong selection are highlighted.
 * @param props - Question, current selection, graded result and selection callback.
 */
export default function QuizOptionList({ question, selectedOptionId, result, onSelect }: QuizOptionListProps) {
  const submitted = result !== undefined;

  return (
    <div className="space-y-3" role="radiogroup">
      {question.answers.map((ans, idx) => {
        const selected = selectedOptionId === ans.id;
        const showCorrect = submitted && result.correctOptionId === ans.id;
        const wrongSelected = submitted && selected && !result.correct;
        return (
          <button
            key={ans.id}
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(ans.id)}
            className={`w-full text-left px-4 py-3 rounded-[8px] border transition-transform duration-150 transform flex items-center gap-4 ${wrongSelected ? "text-red-800 shadow-sm -translate-y-0.5" : showCorrect ? "shadow-sm" : selected ? "bg-green-50 border-green-500 text-green-800 shadow-md scale-[1.01]" : "bg-white text-gray-900 border-[#DDDDDD] hover:bg-[#F5F5F5] hover:shadow-sm hover:-translate-y-0.5"}`}
            style={wrongSelected ? WRONG_STYLE : showCorrect ? CORRECT_STYLE : undefined}
            data-testid={`quiz-option-${idx}`}
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold border ${selected ? "bg-white text-[#007BFF] border-[#007BFF]" : "bg-gray-100 text-gray-700 border-gray-200"}`}>{String.fromCharCode(65 + idx)}</div>
            <div className="flex-1 text-sm md:text-base">{ans.text}</div>
            <div className="ml-2">
              {showCorrect && <Check className="w-5 h-5" style={{ color: CORRECT_COLOR }} />}
              {wrongSelected && <X className="w-5 h-5 text-red-600" />}
            </div>
          </button>
        );
      })}
    </div>
  );
}
