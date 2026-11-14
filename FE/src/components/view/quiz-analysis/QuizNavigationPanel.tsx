import React from "react";

interface QuizNavigationPanelProps {
  questions: any[];
  userAnswers: Record<string, string | string[]>;
  currentIndex: number;
  onJump: (index: number) => void;
}

/** True when the learner selected at least one option for the question. */
export const isAnswered = (selection: string | string[] | undefined) =>
  Array.isArray(selection) ? selection.length > 0 : !!selection;

/**
 * Sidebar grid for jumping between quiz questions, showing answered / current state.
 * @param props - Questions, current answers, active index and jump callback.
 */
export default function QuizNavigationPanel({ questions, userAnswers, currentIndex, onJump }: QuizNavigationPanelProps) {
  return (
    <div className="bg-white border border-gray-100 rounded-[12px] p-4 shadow-sm">
      <h3 className="font-semibold text-gray-800 mb-3">Quiz Navigation</h3>
      <p className="text-xs text-gray-500 mb-3">Click any question to jump directly</p>
      <div className="grid grid-cols-5 gap-2 mb-4">
        {questions.map((q: any, idx: number) => {
          const answered = isAnswered(userAnswers[q.id]);
          const isCurrent = idx === currentIndex;
          return (
            <button
              key={q.id}
              onClick={() => onJump(idx)}
              className={`aspect-square rounded-lg flex items-center justify-center text-sm font-semibold transition-all ${
                isCurrent
                  ? "bg-[#007BFF] text-white shadow-md ring-2 ring-[#007BFF] ring-offset-2"
                  : answered
                  ? "bg-green-100 text-green-700 border border-green-300 hover:bg-green-200"
                  : "bg-gray-100 text-gray-500 border border-gray-200 hover:bg-gray-200"
              }`}
              title={answered ? "Answered" : "Not answered"}
              data-testid={`quiz-nav-${idx}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-xs text-gray-600 pt-3 border-t">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-green-100 border border-green-300"></div>
          <span>Answered</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded bg-gray-100 border border-gray-200"></div>
          <span>Not answered</span>
        </div>
      </div>
    </div>
  );
}
