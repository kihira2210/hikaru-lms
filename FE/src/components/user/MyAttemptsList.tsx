import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, HelpCircle } from "lucide-react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Alert, AlertDescription } from "../ui/alert";
import { contentApi } from "../../services/contentApi";
import type { AttemptSummaryDto } from "../../types/content";
import { formatDate } from "../shared/contentTypeMeta";
import { attemptPercent, isAttemptPassed } from "../../utils/quizScoring";

/** Page size of the attempt history (no pagination UI yet). */
const ATTEMPTS_PAGE_SIZE = 100;

interface MyAttemptsListProps {
  /** Opens the quiz so the learner can retake it. */
  onOpenQuiz: (quizId: string) => void;
  /** Opens the read-only result of a past attempt, with its saved AI diagnosis. */
  onViewResult: (attemptId: string) => void;
}

/**
 * "Completed" tab: the current user's quiz attempts from GET /content/attempts/my.
 * @param props - Callbacks used to retake a quiz or review a past attempt.
 */
export default function MyAttemptsList({ onOpenQuiz, onViewResult }: MyAttemptsListProps) {
  const [attempts, setAttempts] = useState<AttemptSummaryDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Fetches the attempt history (newest first). */
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await contentApi.getMyAttempts({ page: 1, limit: ATTEMPTS_PAGE_SIZE });
      setAttempts(response.items);
    } catch (err) {
      console.error("Failed to load attempt history", err);
      setError(err instanceof Error && err.message ? err.message : "Failed to load attempt history.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (isLoading) return <div className="py-10 text-center text-gray-500" data-testid="attempts-loading">Loading attempts...</div>;

  if (error) {
    return (
      <Alert variant="destructive" data-testid="attempts-error">
        <AlertCircle />
        <AlertDescription className="flex items-center justify-between gap-4">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={() => void load()} data-testid="attempts-retry-btn">Retry</Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (attempts.length === 0) {
    return <div className="py-10 text-center text-gray-500" data-testid="attempts-empty">You have not completed any quiz yet.</div>;
  }

  return (
    <div className="grid grid-cols-3 gap-6">
      {attempts.map((attempt) => {
        const percent = attemptPercent(attempt);
        const passed = isAttemptPassed(attempt);
        return (
          <Card key={attempt.id} className="p-6 rounded-[20px] shadow-sm hover:shadow-md transition-all" data-testid={`attempt-card-${attempt.id}`}>
            <div className="flex items-start justify-between mb-4">
              <div className="p-3 rounded-[12px] bg-[#545ae820]">
                <HelpCircle className="size-6 text-[#545ae8]" />
              </div>
              <Badge className={passed ? "bg-green-600" : "bg-red-500"}>{passed ? "Passed" : "Not passed"}</Badge>
            </div>
            <h3 className="font-['Poppins',sans-serif] text-[20px] text-[#252641] mb-3 line-clamp-1">{attempt.quizTitle}</h3>
            <p className="font-['Poppins',sans-serif] text-[14px] text-[#545ae8] mb-1 font-medium">
              Score: {attempt.score} / {attempt.totalQuestions} ({percent}%)
            </p>
            <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mb-4">
              {formatDate(attempt.finishedAt ?? attempt.startedAt)}
            </p>
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 h-[50px] rounded-[12px] cursor-pointer"
                onClick={() => onViewResult(attempt.id)}
                data-testid={`attempt-view-result-btn-${attempt.id}`}
              >
                View Result
              </Button>
              <Button
                className="flex-1 h-[50px] rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer"
                onClick={() => onOpenQuiz(attempt.quizId)}
                data-testid={`attempt-retake-btn-${attempt.id}`}
              >
                Retake
              </Button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
