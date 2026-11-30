/**
 * Shared DTOs for the AI Service (aligned with ai-engine-specs.md).
 * Payload field names follow the REST contract; Modules map them to Prisma columns.
 */

/** Bloom's Taxonomy levels supported by the quiz generator. */
export type BloomLevel = 'EASY' | 'NORMAL' | 'HARD';

/** AI action types persisted in AILog.actionType. */
export type AIActionType = 'QUIZ_GEN' | 'DISTRACTOR_GEN' | 'ATTEMPT_ANALYSIS' | 'LLM_JUDGE';

/** Origin of a generated item, exposing which resilience tier produced it. */
export type GenerationSource = 'LLM_PRIMARY' | 'LLM_RETRY' | 'FALLBACK_CACHE';

/** Gemini generation parameters tuned for low decoding latency. */
export interface GeminiGenerationConfig {
  temperature: number;
  responseMimeType: 'application/json';
  maxOutputTokens: number;
}

/** Payload for POST /api/v1/ai/quiz-gen. */
export interface QuizGenRequest {
  sourceText: string;
  numberOfQuestions: number;
  difficulty: BloomLevel;
  courseId?: string;
}

/** Payload for POST /api/v1/ai/distractor. */
export interface DistractorRequest {
  question: string;
  correctAnswer: string;
  sourceText?: string;
  numberOfDistractors?: number;
}

/** Payload for POST /api/v1/ai/analyze-attempt. */
export interface AnalyzeAttemptRequest {
  attemptId: string;
}

/** A semantic chunk of the source text (max 1,800 words). */
export interface TextChunk {
  index: number;
  text: string;
  wordCount: number;
}

/** A micro-batch of questions generated in parallel from one chunk. */
export interface GenerationBatch {
  batchIndex: number;
  chunk: TextChunk;
  questionCount: number;
  difficulty: BloomLevel;
  /** 1-based position of this batch among the batches sharing the same chunk. */
  subBatchIndex: number;
  /** Number of batches sharing the same chunk (1 when the chunk is not split). */
  subBatchTotal: number;
}

/** A single AI-generated multiple-choice question (strict JSON schema). */
export interface GeneratedQuestion {
  content: string;
  difficulty: BloomLevel;
  options: { content: string; isAnswer: boolean }[];
  explanation: string;
  evidence_quote: string;
  source: GenerationSource;
}

/** Result of a single micro-batch after the fallback chain resolves. */
export interface BatchResult {
  batchIndex: number;
  questions: GeneratedQuestion[];
  source: GenerationSource;
  latencyMs: number;
  inputTokenCount: number;
  outputTokenCount: number;
  /** Candidate questions dropped by post-generation validation in the accepted tier. */
  rejectedCount: number;
}

/** Aggregated response returned to the client for quiz generation. */
export interface QuizGenerationResult {
  questions: GeneratedQuestion[];
  requestedCount: number;
  generatedCount: number;
  /** True when at least one batch was served by Tier 2 (LLM_RETRY) or Tier 3 (FALLBACK_CACHE). */
  usedFallback: boolean;
  /** Candidates dropped across all batches: schema/grounding rejections plus duplicates. */
  rejectedCount: number;
  /** Subset of rejectedCount removed as exact or near-duplicate questions. */
  duplicateCount: number;
  latencyMs: number;
}

/** Response for POST /api/v1/ai/distractor. */
export interface DistractorResult {
  distractors: string[];
  source: GenerationSource;
}

/** Kind of a course material that can be recommended for review. */
export type MaterialKind = 'DOCUMENT' | 'FLASHCARD_DECK';

/** A verified course material recommended to the learner (enriched to avoid N+1 lookups on the client). */
export interface RecommendedMaterial {
  id: string;
  kind: MaterialKind;
  title: string;
}

/** A knowledge gap exactly as the LLM returns it (material IDs only, unverified). */
export interface RawKnowledgeGap {
  concept: string;
  description: string;
  relatedMaterialIds: string[];
}

/** A diagnosed knowledge gap mapped to verified, enriched course materials. */
export interface KnowledgeGap {
  concept: string;
  description: string;
  relatedMaterials: RecommendedMaterial[];
}

/** Response for POST /api/v1/ai/analyze-attempt. */
export interface AttemptAnalysisResult {
  knowledge_gaps: KnowledgeGap[];
  practiceQuestions: GeneratedQuestion[];
  source: GenerationSource;
  /** True when the diagnosis was served from Attempt.aiAnalysisJson without a new LLM call. */
  fromCache: boolean;
}

/** Outcome of post-generation validation (validateGeneratedContent). */
export interface ValidationReport {
  validItems: GeneratedQuestion[];
  rejectedCount: number;
  errors: string[];
}

/** Snapshot of a user's AI quota for GET /api/v1/ai/quota. */
export interface QuotaStatus {
  dailyRequestLimit: number;
  requestsUsedToday: number;
  monthlyTokenLimit: number;
  tokensUsedThisMonth: number;
  isBlocked: boolean;
  lastResetDate: Date;
}

/** Public AI quota summary returned by GET /api/v1/ai/quota. */
export interface QuotaSummary {
  dailyRequestLimit: number;
  requestsUsedToday: number;
  remainingRequestsToday: number;
  monthlyTokenLimit: number;
  tokensUsedThisMonth: number;
  remainingTokensThisMonth: number;
  isBlocked: boolean;
}

/** Telemetry entry written to AILog after every LLM invocation. */
export interface UsageLogEntry {
  userId: string;
  actionType: AIActionType;
  inputSummary?: string;
  inputTokenCount: number;
  outputTokenCount: number;
  estimatedCost?: number;
  isSuccess: boolean;
  errorMessage?: string;
  providerModel: string;
  clientIp?: string;
  /** End-to-end LLM call latency in milliseconds. */
  latencyMs?: number;
  /** Resilience tier that produced the output. */
  generationSource?: GenerationSource;
  /** Prompt template identifier, e.g. "quiz-gen@v3". */
  promptVersion?: string;
}

/** Kind of artifact judged by the LLM-as-a-Judge evaluator. */
export type EvaluationTargetType = 'QUIZ_DRAFT' | 'QUIZ' | 'ATTEMPT_ANALYSIS';

/** Execution outcome of a judge invocation. */
export type EvaluationStatus = 'COMPLETED' | 'FAILED' | 'TIMEOUT';

/** Overall verdict emitted by the judge. */
export type EvaluationVerdict = 'PASS' | 'NEEDS_REVIEW' | 'FAIL';

/** Score of a single rubric criterion (1-5 scale). */
export interface CriterionScore {
  score: number;
  note?: string;
  [extra: string]: unknown;
}

/** Per-criterion judge scores keyed by criterion name (e.g. groundedness, clarity). */
export type EvaluationMetrics = Record<string, CriterionScore>;

/** Evaluation record written to AIEvaluation after a judge run. */
export interface AIEvaluationEntry {
  generationLogId: string;
  judgeLogId?: string;
  targetType: EvaluationTargetType;
  targetId?: string;
  judgeModel: string;
  rubricVersion: string;
  status?: EvaluationStatus;
  /** Normalized overall score in the range 0.0-1.0. */
  qualityScore?: number;
  verdict?: EvaluationVerdict;
  evaluationMetrics?: EvaluationMetrics;
  /** Per-question breakdown, one entry per evaluated item. */
  itemScores?: Array<{ index: number; metrics: EvaluationMetrics; qualityScore?: number }>;
  rationale?: string;
  errorMessage?: string;
}
