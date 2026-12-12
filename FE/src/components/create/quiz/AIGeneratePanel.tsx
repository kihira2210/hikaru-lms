import React from "react";
import { Button } from "../../ui/button";
import { Textarea } from "../../ui/textarea";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Skeleton } from "../../ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "../../ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { AlertTriangle, Info, Loader2, RotateCcw, Sparkles, X } from "lucide-react";
import type { BloomLevel } from "../../../services/apiClient";
import type { AIQuizGeneration } from "./useAIQuizGeneration";
import { BLOOM_LABELS, QUIZ_COLOR } from "./quiz.types";

/** Form values for an AI generation request. */
export interface AIGenerateForm {
  sourceText: string;
  numberOfQuestions: number;
  difficulty: BloomLevel;
}

export const MIN_SOURCE_CHARS = 200;
export const MAX_SOURCE_CHARS = 50_000;
export const MIN_QUESTIONS = 1;
export const MAX_QUESTIONS = 20;

interface AIGeneratePanelProps {
  form: AIGenerateForm;
  onFormChange: (form: AIGenerateForm) => void;
  generation: AIQuizGeneration;
  onGenerate: () => void;
}

/**
 * Input panel for AI quiz generation: source text, question count, Bloom level,
 * plus loading skeletons, time-based progress text and error/retry feedback.
 */
export default function AIGeneratePanel({ form, onFormChange, generation, onGenerate }: AIGeneratePanelProps) {
  const { isLoading, status, errorMessage, elapsedSeconds, progressMessage, lastResult } = generation;
  const charCount = form.sourceText.trim().length;
  const isSourceValid = charCount >= MIN_SOURCE_CHARS && charCount <= MAX_SOURCE_CHARS;
  const isCountValid =
    Number.isInteger(form.numberOfQuestions) &&
    form.numberOfQuestions >= MIN_QUESTIONS &&
    form.numberOfQuestions <= MAX_QUESTIONS;
  const canGenerate = isSourceValid && isCountValid && !isLoading;
  // Distinguish questions by the resilience tier that produced them.
  const isSuccess = status === "success" && !!lastResult;
  const questions = lastResult?.questions ?? [];
  const hasFallback = questions.some((q) => q.source === "FALLBACK_CACHE");
  const hasRetry = questions.some((q) => q.source === "LLM_RETRY");
  const isShortfall = !!lastResult && lastResult.generatedCount < lastResult.requestedCount;
  const showPartialWarning = isSuccess && (hasFallback || (!hasRetry && isShortfall));
  const showRetryNotice = isSuccess && !hasFallback && hasRetry;

  return (
    <div className="space-y-6" data-testid="ai-generate-panel">
      <div className="space-y-2">
        <Label className="text-gray-600 font-medium">
          Source Text <span style={{ color: "red" }}>*</span>
        </Label>
        <Textarea
          data-testid="ai-source-text"
          value={form.sourceText}
          disabled={isLoading}
          onChange={(e) => onFormChange({ ...form, sourceText: e.target.value })}
          placeholder="Paste lecture notes or document content here. Questions will be grounded in this text..."
          className="min-h-[200px] p-4 bg-gray-50 border-gray-200 focus:bg-white focus:border-[#545ae8] rounded-xl shadow-sm"
        />
        <p className={`text-xs text-right ${charCount > 0 && !isSourceValid ? "text-red-500" : "text-gray-400"}`}>
          {charCount.toLocaleString()} / {MAX_SOURCE_CHARS.toLocaleString()} characters (min {MIN_SOURCE_CHARS})
        </p>
      </div>

      <div className="flex flex-wrap gap-4">
        <div className="space-y-2 w-40">
          <Label className="text-gray-600 font-medium">Questions</Label>
          <Input
            data-testid="ai-num-questions"
            type="number"
            min={MIN_QUESTIONS}
            max={MAX_QUESTIONS}
            value={Number.isNaN(form.numberOfQuestions) ? "" : form.numberOfQuestions}
            disabled={isLoading}
            onChange={(e) => onFormChange({ ...form, numberOfQuestions: parseInt(e.target.value, 10) })}
            className={`h-11 rounded-xl ${!isCountValid ? "border-red-500 ring-1 ring-red-500" : ""}`}
          />
        </div>
        <div className="space-y-2 w-60">
          <Label className="text-gray-600 font-medium">Difficulty (Bloom)</Label>
          <Select
            value={form.difficulty}
            disabled={isLoading}
            onValueChange={(v: string) =>onFormChange({ ...form, difficulty: v as BloomLevel })}
          >
            <SelectTrigger data-testid="ai-difficulty" className="h-11 rounded-xl">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(BLOOM_LABELS) as BloomLevel[]).map((level) => (
                <SelectItem key={level} value={level} data-testid={`ai-difficulty-${level.toLowerCase()}`}>
                  {BLOOM_LABELS[level]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex gap-3">
        <Button
          data-testid="ai-generate-btn"
          onClick={onGenerate}
          disabled={!canGenerate}
          className="h-12 px-6 rounded-xl text-white cursor-pointer"
          style={{ backgroundColor: QUIZ_COLOR }}
        >
          {isLoading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Sparkles className="w-5 h-5 mr-2" />}
          {isLoading ? "Generating..." : "Generate with AI"}
        </Button>
        {isLoading && (
          <Button data-testid="ai-cancel-btn" variant="outline" onClick={generation.cancel} className="h-12 rounded-xl cursor-pointer">
            <X className="w-4 h-4 mr-2" /> Cancel
          </Button>
        )}
      </div>

      {isLoading && (
        <div className="space-y-3" data-testid="ai-loading-skeleton" aria-live="polite">
          <p className="text-sm font-medium" style={{ color: QUIZ_COLOR }} data-testid="ai-progress-text">
            {progressMessage} <span className="text-gray-400">({elapsedSeconds}s)</span>
          </p>
          {Array.from({ length: Math.min(isCountValid ? form.numberOfQuestions : 3, 5) }).map((_, i) => (
            <div key={i} className="p-4 rounded-xl border border-gray-200 space-y-3">
              <Skeleton className="h-5 w-3/4" />
              <div className="grid grid-cols-2 gap-2">
                {[0, 1, 2, 3].map((j) => (
                  <Skeleton key={j} className="h-9 w-full" />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {(status === "error" || status === "timeout") && (
        <Alert variant="destructive" data-testid="ai-error-alert">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>{status === "timeout" ? "Generation timed out" : "Generation failed"}</AlertTitle>
          <AlertDescription>
            <p>{errorMessage}</p>
            <Button
              data-testid="ai-retry-btn"
              variant="outline"
              size="sm"
              onClick={onGenerate}
              disabled={!canGenerate}
              className="mt-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 mr-1" /> Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {showPartialWarning && (
        <Alert data-testid="ai-partial-warning" className="border-amber-300 bg-amber-50 text-amber-800">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Partial result</AlertTitle>
          <AlertDescription>
            Generated {lastResult!.generatedCount} of {lastResult!.requestedCount} questions
            {hasFallback ? " (some came from the fallback cache)" : ""}. Review carefully.
          </AlertDescription>
        </Alert>
      )}

      {showRetryNotice && (
        <Alert data-testid="ai-retry-notice" className="border-blue-200 bg-blue-50 text-blue-800">
          <Info className="h-4 w-4" />
          <AlertDescription>
            Generated {lastResult!.generatedCount} of {lastResult!.requestedCount} questions (recovered automatically
            via Tier-2 retry). Review before saving.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
