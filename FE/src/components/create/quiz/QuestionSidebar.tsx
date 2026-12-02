import React from "react";
import { Button } from "../../ui/button";
import { Copy, Plus, Sparkles, X } from "lucide-react";
import SidebarPagination from "./SidebarPagination";
import { validateQuestion } from "./quizMappers";
import { Question, QUESTIONS_PER_PAGE, QUIZ_COLOR } from "./quiz.types";

interface QuestionSidebarProps {
  questions: Question[];
  activeQuestionId: string;
  showErrors: boolean;
  page: number;
  onPageChange: (page: number) => void;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * Left sidebar listing quiz questions with pagination,
 * per-question duplicate/delete actions and validation highlighting.
 */
export default function QuestionSidebar({
  questions,
  activeQuestionId,
  showErrors,
  page,
  onPageChange,
  onSelect,
  onAdd,
  onDuplicate,
  onDelete,
}: QuestionSidebarProps) {
  const totalPages = Math.ceil(questions.length / QUESTIONS_PER_PAGE);
  const startIndex = (page - 1) * QUESTIONS_PER_PAGE;
  const visible = questions.slice(startIndex, startIndex + QUESTIONS_PER_PAGE);

  return (
    <div
      className="w-[340px] bg-gray-50 border-r border-gray-200 flex flex-col shrink-0 h-full"
      style={{ width: "340px", minWidth: "340px", maxWidth: "340px", flexShrink: 0 }}
    >
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {visible.map((q, idx) => {
          const realIndex = startIndex + idx;
          const isActive = activeQuestionId === q.id;
          const isValid = !showErrors || validateQuestion(q);

          return (
            <div
              key={q.id}
              data-testid={`quiz-sidebar-question-${realIndex}`}
              onClick={() => onSelect(q.id)}
              className={`relative p-4 rounded-xl border cursor-pointer transition-all group ${
                isActive
                  ? `border-[${QUIZ_COLOR}] bg-white shadow-md ring-1 ring-[${QUIZ_COLOR}]/20`
                  : "border-gray-200 bg-white hover:border-gray-300 shadow-sm"
              } ${!isValid ? "!border-red-500 ring-1 ring-red-500 bg-red-50" : ""}`}
              style={{ overflow: "hidden", minWidth: 0, ...(isActive && isValid ? { borderColor: QUIZ_COLOR } : {}) }}
            >
              <div className="flex justify-between items-start mb-1">
                <span
                  className={`flex items-center gap-1 text-xs font-bold uppercase tracking-wider ${
                    isActive ? `text-[${QUIZ_COLOR}]` : "text-gray-500"
                  }`}
                  style={isActive ? { color: QUIZ_COLOR } : {}}
                >
                  Question {realIndex + 1}
                  {q.evidenceQuote && (
                    <Sparkles className="w-3 h-3" aria-label="AI generated" />
                  )}
                </span>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicate(q.id);
                    }}
                    className="p-1 hover:bg-gray-100 rounded text-gray-500 cursor-pointer"
                    title="Duplicate"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {questions.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(q.id);
                      }}
                      className="p-1 hover:bg-gray-100 rounded text-gray-400 cursor-pointer"
                      title="Delete"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p
                className="text-sm text-gray-700 font-medium line-clamp-1 min-h-[1.25rem]"
                style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block", width: "100%" }}
              >
                {q.text || <span className="text-gray-300 italic">Empty question...</span>}
              </p>
            </div>
          );
        })}

        <Button
          data-testid="quiz-add-question-btn"
          onClick={onAdd}
          className="w-full py-6 border-2 border-dashed border-gray-300 text-gray-500 hover:border-[#545ae8] hover:text-[#545ae8] bg-white hover:bg-blue-50 transition-all rounded-xl mt-4 shadow-sm"
        >
          <Plus className="w-5 h-5 mr-2" /> Add Question
        </Button>
      </div>

      {totalPages > 1 && (
        <div className="p-2 border-t border-gray-200 bg-white flex justify-center items-center shrink-0 min-h-[60px]">
          <SidebarPagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
        </div>
      )}
    </div>
  );
}
