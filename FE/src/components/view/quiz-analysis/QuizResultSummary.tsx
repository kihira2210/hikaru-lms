import React from "react";

interface QuizResultSummaryProps {
  score: number;
  totalQuestions: number;
  activeQuestion: any;
  /** Local grading result of the active question. */
  activeResult?: { correct: boolean; provided: string[] };
}

/**
 * Score line and correctness feedback for the currently displayed question.
 * @param props - Score, question count, active question and its grading result.
 */
export default function QuizResultSummary({ score, totalQuestions, activeQuestion, activeResult }: QuizResultSummaryProps) {
  const percent = Math.round((score / Math.max(1, totalQuestions)) * 100);
  const correctAnswers = (activeQuestion?.answers ?? [])
    .filter((a: any) => a.isCorrect)
    .map((a: any) => a.text)
    .join(", ");

  return (
    <>
      <div className="mt-4 text-center text-sm text-gray-700" data-testid="quiz-score">
        Score: {score} / {totalQuestions} ({percent}%)
      </div>
      {activeResult && (
        <div className="mt-2 text-sm" data-testid="quiz-question-feedback">
          {activeResult.provided.length === 0 ? (
            <div className="text-gray-500">You did not answer this question.</div>
          ) : activeResult.correct ? (
            <div className="text-green-600">Correct</div>
          ) : (
            <div className="text-red-600">Incorrect — Correct: {correctAnswers}</div>
          )}
        </div>
      )}
    </>
  );
}
