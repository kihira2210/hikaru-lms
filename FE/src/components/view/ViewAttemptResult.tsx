import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Undo2 } from "lucide-react";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Badge } from "../ui/badge";
import { Alert, AlertDescription } from "../ui/alert";
import NavigationHeader from "../shared/NavigationHeader";
import BackButton from "../shared/BackButton";
import RelatedStudyMaterial, { openFromAttempt } from "../shared/RelatedStudyMaterial";
import type { RecommendedMaterial } from "../../services/apiClient";
import { formatDate } from "../shared/contentTypeMeta";
import QuizNavigationPanel from "./quiz-analysis/QuizNavigationPanel";
import QuizOptionList from "./quiz-analysis/QuizOptionList";
import QuizResultSummary from "./quiz-analysis/QuizResultSummary";
import AttemptAnalysisPanel from "./quiz-analysis/AttemptAnalysisPanel";
import { useAttemptAnalysis } from "./quiz-analysis/useAttemptAnalysis";
import { useAttemptDetail } from "./quiz-analysis/useAttemptDetail";
import { MATERIAL_ROUTES, toStudyItems } from "./quiz-analysis/analysisMappers";

interface ViewAttemptResultProps {
  /** Persisted attempt to review. */
  contentId: string;
  onBack: () => void;
  onNavigate?: (page: string, data?: any) => void;
  onSignOut?: () => void;
  currentUser?: { name: string; email?: string; avatar?: string };
}

/**
 * Read-only review of a past quiz attempt opened from History ("View Result"): the questions,
 * the learner's choices and the answer key as frozen in the Immutable Snapshot, plus the AI
 * Learning Advisor. A previously saved diagnosis is reloaded automatically; the backend serves
 * it from aiAnalysisJson (`fromCache: true`) without calling the LLM or spending quota.
 */
export default function ViewAttemptResult({ contentId, onBack, onNavigate, onSignOut, currentUser }: ViewAttemptResultProps) {
  const { detail, questions, results, userAnswers, isLoading, error, reload } = useAttemptDetail(contentId);
  const analysis = useAttemptAnalysis(contentId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const cacheRequested = useRef(false);

  // Reload the saved diagnosis once; attempts never analyzed keep the manual trigger
  useEffect(() => {
    if (!detail || !detail.aiAnalysis || cacheRequested.current) return;
    cacheRequested.current = true;
    void analysis.analyze();
  }, [detail, analysis]);

  /** Opens a recommended material; its "Back" returns to this attempt result. */
  const openMaterial = (material: RecommendedMaterial) =>
    onNavigate?.(MATERIAL_ROUTES[material.kind], openFromAttempt(material.id, contentId));
  const studyItems = useMemo(
    () => (analysis.result ? toStudyItems(analysis.result.knowledge_gaps, openMaterial) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [analysis.result]
  );

  if (isLoading) return <div className="p-10 text-center" data-testid="attempt-result-loading">Loading result...</div>;
  if (error || !detail || !results) {
    return (
      <div className="p-10 flex flex-col items-center gap-4" data-testid="attempt-result-error">
        <Alert variant="destructive" className="max-w-xl">
          <AlertCircle />
          <AlertDescription>{error ?? "Attempt not found."}</AlertDescription>
        </Alert>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onBack} data-testid="attempt-result-back-btn">Back</Button>
          <Button onClick={() => void reload()} data-testid="attempt-result-retry-btn">Retry</Button>
        </div>
      </div>
    );
  }

  const activeQuestion = questions[currentIndex] ?? questions[0];
  const goTo = (index: number) => setCurrentIndex(Math.min(questions.length - 1, Math.max(0, index)));

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans">
      <NavigationHeader
        onNavigate={onNavigate ?? (() => {})}
        onSignOut={onSignOut ?? (() => {})}
        currentPage="history"
        currentUser={currentUser ?? { name: "Anonymous" }}
        isAdmin={false}
      />

      <div className="max-w-[1680px] mx-auto px-[120px] w-full flex items-center justify-between gap-4" style={{ paddingTop: 28 }}>
        <BackButton onClick={onBack} label="Back to History" testId="attempt-result-back-btn" />
        <Button variant="outline" onClick={() => onNavigate?.("view-quiz", detail.quizId)} data-testid="attempt-result-retake-btn">
          <Undo2 className="w-4 h-4 mr-2" /> Retake Quiz
        </Button>
      </div>

      <div className="flex-1 max-w-[1680px] mx-auto px-[120px] w-full grid grid-cols-1 md:grid-cols-[1fr,320px] gap-8" style={{ paddingTop: 32, paddingBottom: 32 }}>
        <main className="flex-1 rounded-[8px] shadow-sm p-6 bg-white border border-[#DDDDDD]" data-testid="attempt-result-view">
          <div className="rounded-md p-4 bg-[#F5F5F5] -mt-6 -ml-6 -mr-6 mb-6 border border-[#DDDDDD]">
            <Label className="text-[26px] font-semibold text-gray-800">{detail.quiz.title}</Label>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-600">
              <span>Submitted {formatDate(detail.finishedAt ?? detail.startedAt)}</span>
              <span>• Passing score {detail.quiz.passingScore}%</span>
              {detail.fromSnapshot && (
                <Badge variant="secondary" data-testid="attempt-result-snapshot-badge">As submitted (snapshot)</Badge>
              )}
            </div>
          </div>

          {activeQuestion && (
            <div className="space-y-4">
              <div>
                <Label className="text-gray-600 font-medium">Question {currentIndex + 1} / {questions.length}</Label>
                <div className="mt-2 text-[19px] font-medium text-gray-900">{activeQuestion.text}</div>
              </div>
              <QuizOptionList
                question={activeQuestion}
                selectedOptionId={userAnswers[activeQuestion.id]}
                result={results.perQuestion[activeQuestion.id]}
                onSelect={() => {}}
              />
              <div className="flex items-center gap-2 pt-4">
                <Button disabled={currentIndex === 0} onClick={() => goTo(currentIndex - 1)} data-testid="attempt-result-prev-btn">
                  <ChevronLeft className="w-4 h-4 mr-2" /> Prev
                </Button>
                <Button disabled={currentIndex === questions.length - 1} onClick={() => goTo(currentIndex + 1)} data-testid="attempt-result-next-btn">
                  Next <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
              <QuizResultSummary
                score={detail.score}
                totalQuestions={detail.totalQuestions}
                activeQuestion={activeQuestion}
                activeResult={results.perQuestion[activeQuestion.id]}
              />
              <AttemptAnalysisPanel
                analysis={analysis}
                attemptId={contentId}
                hasMistakes={detail.score < detail.totalQuestions}
                onOpenMaterial={openMaterial}
              />
            </div>
          )}
        </main>

        <aside className="hidden md:block">
          <div className="space-y-6">
            <QuizNavigationPanel questions={questions} userAnswers={userAnswers} currentIndex={currentIndex} onJump={goTo} />
            {analysis.result && (
              <RelatedStudyMaterial
                items={studyItems}
                title="Recommended for you"
                isLoading={analysis.isLoading}
                emptyText="No course materials matched your knowledge gaps."
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
