/**
 * AI Service API (quiz generation and attempt analysis) and its DTOs.
 */
import { apiRequest } from './httpClient';

/** Bloom's Taxonomy levels accepted by the AI quiz generator. */
export type BloomLevel = 'EASY' | 'NORMAL' | 'HARD';

/** Resilience tier that produced a generated question. */
export type GenerationSource = 'LLM_PRIMARY' | 'LLM_RETRY' | 'FALLBACK_CACHE';

/** Request body (inside the `payload` wrapper) for POST /ai/quiz-gen. */
export interface QuizGenRequest {
  sourceText: string;
  numberOfQuestions: number;
  difficulty: BloomLevel;
  courseId?: string;
}

/** A single AI-generated multiple-choice question. */
export interface GeneratedQuestion {
  content: string;
  difficulty: BloomLevel;
  options: { content: string; isAnswer: boolean }[];
  explanation: string;
  evidence_quote: string;
  source: GenerationSource;
}

/** Aggregated response of POST /ai/quiz-gen. */
export interface QuizGenerationResult {
  questions: GeneratedQuestion[];
  requestedCount: number;
  generatedCount: number;
  usedFallback: boolean;
  latencyMs: number;
}

/** Kind of a recommended course material. */
export type MaterialKind = 'DOCUMENT' | 'FLASHCARD_DECK';

/** A verified course material recommended by the AI advisor. */
export interface RecommendedMaterial {
  id: string;
  kind: MaterialKind;
  title: string;
}

/** A diagnosed knowledge gap with its recommended review materials. */
export interface KnowledgeGap {
  concept: string;
  description: string;
  relatedMaterials: RecommendedMaterial[];
}

/** Response of POST /ai/analyze-attempt. */
export interface AttemptAnalysisResult {
  knowledge_gaps: KnowledgeGap[];
  practiceQuestions: GeneratedQuestion[];
  source: GenerationSource;
  fromCache: boolean;
}

/** Response of GET /ai/quota: the caller's AI allowance for today and this month. */
export interface AIQuotaDto {
  dailyRequestLimit: number;
  requestsUsedToday: number;
  remainingRequestsToday: number;
  monthlyTokenLimit: number;
  tokensUsedThisMonth: number;
  remainingTokensThisMonth: number;
  isBlocked: boolean;
}

/**
 * AI Service API endpoints.
 */
export const aiApi = {
  /**
   * Fetches the signed-in user's AI quota (created with defaults on first access).
   * @returns Daily request and monthly token limits, usage and remaining allowance.
   */
  getQuota: async () => apiRequest<AIQuotaDto>('/ai/quota'),

  /**
   * Requests (or re-reads from cache) the AI diagnosis of a persisted attempt.
   * @param attemptId - Attempt ID returned by contentApi.submitAttempt.
   * @param signal - Optional AbortSignal used for cancel / client-side timeout.
   * @returns Knowledge gaps with enriched materials and 3 practice questions.
   */
  analyzeAttempt: async (attemptId: string, signal?: AbortSignal) => {
    return apiRequest<AttemptAnalysisResult>('/ai/analyze-attempt', {
      method: 'POST',
      body: JSON.stringify({ attemptId }),
      signal,
    });
  },

  /**
   * Generates draft quiz questions from source text.
   * The backend controller expects the body wrapped as `{ payload: {...} }`.
   * @param request - Source text, question count and Bloom difficulty.
   * @param signal - Optional AbortSignal used for cancel / client-side timeout.
   * @returns Generated questions and generation metrics.
   */
  generateQuiz: async (request: QuizGenRequest, signal?: AbortSignal) => {
    return apiRequest<QuizGenerationResult>('/ai/quiz-gen', {
      method: 'POST',
      body: JSON.stringify({ payload: request }),
      signal,
    });
  },
};
