import React, { useState } from "react";
import { Check, X } from "lucide-react";
import { GeneratedQuestion } from "../../../services/apiClient";

interface PracticeQuestionListProps {
  questions: GeneratedQuestion[];
}

/**
 * Interactive list of AI practice questions. Picking an option reveals correctness,
 * the explanation and the grounding evidence quote for that question.
 * @param props - Practice questions returned by the AI advisor.
 */
export default function PracticeQuestionList({ questions }: PracticeQuestionListProps) {
  // Selected option index per question index
  const [picked, setPicked] = useState<Record<number, number>>({});

  if (questions.length === 0) return null;

  return (
    <div className="space-y-4" data-testid="practice-question-list">
      <h4 className="font-semibold text-gray-800">Targeted practice</h4>
      {questions.map((q, qIdx) => {
        const choice = picked[qIdx];
        const answered = choice !== undefined;
        return (
          <div key={qIdx} className="rounded-[8px] border border-[#DDDDDD] p-4" data-testid={`practice-question-${qIdx}`}>
            <div className="mb-3 text-sm font-medium text-gray-900">
              {qIdx + 1}. {q.content}
            </div>
            <div className="space-y-2">
              {q.options.map((opt, oIdx) => {
                const isChosen = choice === oIdx;
                const style = !answered
                  ? "border-[#DDDDDD] bg-white hover:bg-[#F5F5F5]"
                  : opt.isAnswer
                  ? "border-[#007BFF] bg-[#E6F0FF]"
                  : isChosen
                  ? "border-red-400 bg-red-50 text-red-800"
                  : "border-[#DDDDDD] bg-white opacity-70";
                return (
                  <button
                    key={oIdx}
                    type="button"
                    disabled={answered}
                    onClick={() => setPicked((prev) => ({ ...prev, [qIdx]: oIdx }))}
                    className={`flex w-full items-center gap-3 rounded-[8px] border px-3 py-2 text-left text-sm transition-colors ${style}`}
                    data-testid={`practice-option-${qIdx}-${oIdx}`}
                  >
                    <span className="font-semibold">{String.fromCharCode(65 + oIdx)}.</span>
                    <span className="flex-1">{opt.content}</span>
                    {answered && opt.isAnswer && <Check className="h-4 w-4 text-[#007BFF]" />}
                    {answered && isChosen && !opt.isAnswer && <X className="h-4 w-4 text-red-600" />}
                  </button>
                );
              })}
            </div>
            {answered && (
              <div className="mt-3 space-y-2 text-sm" data-testid={`practice-explanation-${qIdx}`}>
                <div className={q.options[choice]?.isAnswer ? "text-green-600" : "text-red-600"}>
                  {q.options[choice]?.isAnswer ? "Correct!" : "Not quite."}
                </div>
                <div className="text-gray-700">{q.explanation}</div>
                {q.evidence_quote && (
                  <blockquote className="border-l-4 border-[#49bbbd] bg-gray-50 px-3 py-2 italic text-gray-600">
                    “{q.evidence_quote}”
                  </blockquote>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
