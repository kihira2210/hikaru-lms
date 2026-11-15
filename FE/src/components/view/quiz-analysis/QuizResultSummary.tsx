import React from "react";
import type { Question } from "../../create/quiz/quiz.types";
import type { QuestionResult } from "../../../utils/quizScoring";

interface QuizResultSummaryProps {
  score: number;
  totalQuestions: number;
  activeQuestion: Question;
  /** Server-graded result of the active question. */
  activeResult?: QuestionResult;
}

/**
 * Score line and correctness feedback for the currently displayed question,
 * based solely on the backend grading result.
 * @param props - Score, question count, active question and its server-graded result.
 */
export default function QuizResultSummary({ score, totalQuestions, activeQuestion, activeResult }: QuizResultSummaryProps) {
  const percent = Math.round((score / Math.max(1, totalQuestions)) * 100);
  const correctAnswer = activeQuestion.answers.find((a) => a.id === activeResult?.correctOptionId)?.text;

  return (
    <>
      <div className="mt-4 text-center text-sm text-gray-700" data-testid="quiz-score">
        Score: {score} / {totalQuestions} ({percent}%)
      </div>
      {activeResult && (
        <div className="mt-2 text-sm" data-testid="quiz-question-feedback">
          {activeResult.selectedOptionId === null ? (
            <div className="text-gray-500">You did not answer this question.</div>
          ) : activeResult.correct ? (
            <div className="text-green-600">Correct</div>
          ) : (
            <div className="text-red-600">Incorrect{correctAnswer ? ` — Correct: ${correctAnswer}` : ""}</div>
          )}
        </div>
      )}
    </>
  );
}
