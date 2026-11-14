import React from "react";
import { AlertCircle, BookOpen, FileText, Layers, Sparkles } from "lucide-react";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Skeleton } from "../../ui/skeleton";
import { Alert, AlertDescription } from "../../ui/alert";
import { RecommendedMaterial } from "../../../services/apiClient";
import PracticeQuestionList from "./PracticeQuestionList";
import type { AttemptAnalysis } from "./useAttemptAnalysis";
import type { PersistStatus } from "./useQuizSubmission";

interface AttemptAnalysisPanelProps {
  analysis: AttemptAnalysis;
  persistStatus: PersistStatus;
  hasMistakes: boolean;
  onOpenMaterial: (material: RecommendedMaterial) => void;
}

/**
 * Result-view panel of the Student Adaptive Learning Advisor: the "Analyze with AI" trigger,
 * the loading state, errors with retry, knowledge gaps and the targeted practice questions.
 * @param props - Analysis hook state, persistence status of the attempt and navigation callback.
 */
export default function AttemptAnalysisPanel({ analysis, persistStatus, hasMistakes, onOpenMaterial }: AttemptAnalysisPanelProps) {
  const { status, result, errorMessage, progressMessage, elapsedSeconds } = analysis;

  if (!hasMistakes) {
    return (
      <div className="mt-6 rounded-[8px] bg-green-50 p-4 text-sm text-green-700" data-testid="analysis-no-mistakes">
        Perfect score — no mistakes to analyze. 🎉
      </div>
    );
  }

  const canAnalyze = persistStatus === "saved";
  const showTrigger = status === "idle" || status === "error" || status === "timeout";

  return (
    <section className="mt-6 rounded-[8px] border border-[#DDDDDD] p-4" data-testid="attempt-analysis-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-semibold text-gray-800">
          <Sparkles className="h-5 w-5 text-[#49bbbd]" /> AI Learning Advisor
        </div>
        {showTrigger && (
          <Button
            onClick={() => void analysis.analyze()}
            disabled={!canAnalyze}
            title={canAnalyze ? undefined : "Sign in and submit this quiz online to enable AI analysis."}
            className="bg-[#49bbbd] text-white hover:bg-[#3a9a9c]"
            data-testid="analyze-attempt-btn"
          >
            <Sparkles className="mr-2 h-4 w-4" /> {status === "idle" ? "Analyze my mistakes with AI" : "Retry analysis"}
          </Button>
        )}
      </div>

      {persistStatus === "unavailable" && (
        <p className="mt-2 text-xs text-gray-500" data-testid="analysis-unavailable">
          This attempt was not saved to the server, so AI analysis is unavailable.
        </p>
      )}

      {status === "loading" && (
        <div className="mt-4 space-y-3" data-testid="analysis-loading" aria-live="polite">
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-[#49bbbd] border-t-transparent" />
            <span>{progressMessage}</span>
            <span className="text-xs text-gray-400">{elapsedSeconds}s</span>
            <Button variant="ghost" size="sm" onClick={analysis.cancel} data-testid="analysis-cancel-btn">
              Cancel
            </Button>
          </div>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      )}

      {(status === "error" || status === "timeout") && errorMessage && (
        <Alert variant="destructive" className="mt-4" data-testid="analysis-error">
          <AlertCircle />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {status === "success" && result && (
        <div className="mt-4 space-y-6" data-testid="analysis-result">
          <div className="flex flex-wrap gap-2">
            {result.fromCache && <Badge variant="secondary" data-testid="analysis-cached-badge">Saved diagnosis</Badge>}
            {result.source === "FALLBACK_CACHE" && (
              <Badge variant="outline" data-testid="analysis-fallback-badge">Basic analysis (AI unavailable)</Badge>
            )}
          </div>

          <div className="space-y-3">
            <h4 className="flex items-center gap-2 font-semibold text-gray-800">
              <BookOpen className="h-4 w-4" /> Knowledge gaps
            </h4>
            {result.knowledge_gaps.length === 0 && <p className="text-sm text-gray-500">No knowledge gaps were identified.</p>}
            {result.knowledge_gaps.map((gap, idx) => (
              <div key={idx} className="rounded-[8px] bg-[#F5F5F5] p-3" data-testid={`knowledge-gap-${idx}`}>
                <div className="font-medium text-gray-900">{gap.concept}</div>
                <p className="mt-1 text-sm text-gray-600">{gap.description}</p>
                {gap.relatedMaterials.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {gap.relatedMaterials.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onOpenMaterial(m)}
                        className="flex items-center gap-1 rounded-full border border-[#49bbbd] bg-white px-3 py-1 text-xs text-[#252641] hover:bg-[#49bbbd] hover:text-white"
                        data-testid="gap-material-link"
                      >
                        {m.kind === "FLASHCARD_DECK" ? <Layers className="h-3 w-3" /> : <FileText className="h-3 w-3" />}
                        {m.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <PracticeQuestionList questions={result.practiceQuestions} />
        </div>
      )}
    </section>
  );
}
