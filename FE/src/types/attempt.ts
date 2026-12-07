/**
 * Quiz attempt DTOs (POST /content/:id/attempt, GET /content/attempts/*).
 * Re-exported by ./content so callers can import every Content DTO from one place.
 */
import type { QuestionDto } from "./content";

/** One submitted answer for POST /content/:id/attempt. */
export interface AttemptAnswer {
  questionId: string;
  selectedOptionId: string | null;
}

/** Persisted attempt returned by POST /content/:id/attempt. */
export interface SubmittedAttemptDto {
  id: string;
  quizId: string;
  score: number;
  results: { questionId: string; selectedOptionId: string | null; isCorrect: boolean }[];
}

/** History row returned by GET /content/attempts/my (totals and passing score come from the snapshot). */
export interface AttemptSummaryDto {
  id: string;
  quizId: string;
  score: number;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  quizTitle: string;
  totalQuestions: number;
  passingScore: number;
}

/** Detailed attempt returned by GET /content/attempts/:id. */
export interface AttemptDetailDto {
  id: string;
  quizId: string;
  userId: string;
  score: number;
  status: string;
  startedAt: string;
  finishedAt: string | null;
  totalQuestions: number;
  quiz: { id: string; title: string; passingScore: number };
  results: {
    id: string;
    questionId: string;
    selectedOptionId: string | null;
    isCorrect: boolean;
    questionOrder: number;
    question: QuestionDto;
  }[];
  /** Cached AI diagnosis (shape: AttemptAnalysisResult), or null when not analyzed. */
  aiAnalysis: unknown;
  /** True when questions, answer key and passing score were rebuilt from the Immutable Snapshot. */
  fromSnapshot?: boolean;
}
