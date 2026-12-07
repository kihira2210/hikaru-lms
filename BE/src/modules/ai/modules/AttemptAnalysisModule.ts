import { GeminiClient } from './GeminiClient';
import { GEMINI_MODEL, PER_CALL_TIMEOUT_MS } from '../ai.config';
import { sanitizeJsonResponse, validateGeneratedContent } from '../utils/aiResponse.util';
import { AnalyzeAttemptRequest, AttemptAnalysisResult, KnowledgeGap, RawKnowledgeGap, RecommendedMaterial } from '../ai.types';
import { UsageAndLogRepository } from '../repositories/UsageAndLogRepository';
import { SubmissionRepository } from '../../content/repositories/SubmissionRepository';
import { QuizRepository } from '../../content/repositories/QuizRepository';
import { DocumentRepository } from '../../content/repositories/DocumentRepository';
import { FlashcardRepository } from '../../content/repositories/FlashcardRepository';
import { parseQuizSnapshot } from '../../content/quiz.snapshot';
import {
  AttemptContext, PRACTICE_QUESTION_COUNT, buildAttemptFallback, buildAttemptPrompt,
  buildMistakesText, parseCachedAnalysis, quizFromRecord, quizFromSnapshot,
} from './attemptAnalysis.helpers';

/** Token usage and latency of the Gemini call; latency is absent when no response arrived. */
interface LlmTelemetry {
  inputTokens: number;
  outputTokens: number;
  latencyMs?: number;
}

/**
 * Student Adaptive Learning Advisor: diagnoses knowledge gaps from quiz attempts
 * and produces grounded, targeted practice questions with a database-backed fallback.
 * Successful LLM diagnoses are cached in Attempt.aiAnalysisJson to protect the AI quota.
 */
export class AttemptAnalysisModule {
  /**
   * @param submissionRepository - Attempt and result data access.
   * @param quizRepository - Quiz, question and option data access.
   * @param documentRepository - Document data access for material grounding.
   * @param flashcardRepository - Flashcard deck data access for material grounding.
   * @param usageAndLogRepository - AILog telemetry persistence.
   * @param geminiClient - Shared Gemini client.
   */
  constructor(
    private readonly submissionRepository: SubmissionRepository = new SubmissionRepository(),
    private readonly quizRepository: QuizRepository = new QuizRepository(),
    private readonly documentRepository: DocumentRepository = new DocumentRepository(),
    private readonly flashcardRepository: FlashcardRepository = new FlashcardRepository(),
    private readonly usageAndLogRepository: UsageAndLogRepository = new UsageAndLogRepository(),
    private readonly geminiClient: GeminiClient = new GeminiClient(),
  ) {}

  /**
   * Diagnoses knowledge gaps from an attempt and produces adaptive practice.
   * Returns the cached diagnosis when one exists, so the LLM is called at most once per attempt.
   * @param userId - Authenticated learner ID.
   * @param payload - Attempt ID to analyze.
   * @returns Knowledge gaps mapped to enriched course materials and 3 practice questions.
   */
  async analyzeAttempt(userId: string, payload: AnalyzeAttemptRequest): Promise<AttemptAnalysisResult> {
    // 1. Load real attempt data; a database failure degrades to an empty fallback instead of a 5xx
    let context: AttemptContext | null;
    try {
      context = await this.loadAttemptContext(userId, payload.attemptId);
    } catch (error: any) {
      console.warn(`[AI Engine - Attempt Analysis] DB lookup failed for attempt ${payload.attemptId}:`, error?.message ?? error);
      return buildAttemptFallback(null);
    }
    if (!context) throw new Error('Attempt not found or access denied.');

    // 2. Serve the cached diagnosis without spending quota
    const cached = parseCachedAnalysis(context.cachedAnalysisJson);
    if (cached) return cached;

    if (context.wrongQuestions.length === 0) {
      return { knowledge_gaps: [], practiceQuestions: [], source: 'FALLBACK_CACHE', fromCache: false };
    }

    const telemetry: LlmTelemetry = { inputTokens: 0, outputTokens: 0 };
    try {
      // 3. Call Gemini with hard timeout protection (AbortController inside GeminiClient)
      const geminiResult = await this.geminiClient.callGeminiWithTimeout(buildAttemptPrompt(context), PER_CALL_TIMEOUT_MS);
      telemetry.inputTokens = geminiResult.inputTokens;
      telemetry.outputTokens = geminiResult.outputTokens;
      telemetry.latencyMs = geminiResult.latencyMs;

      // 4. Parse the response as a single JSON object
      const parsed = sanitizeJsonResponse(geminiResult.text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Attempt analysis response must be a JSON object.');
      }
      const analysis = parsed as { knowledge_gaps?: unknown; practiceQuestions?: unknown };
      if (!Array.isArray(analysis.knowledge_gaps) || !Array.isArray(analysis.practiceQuestions)) {
        throw new Error('Invalid attempt analysis structure: missing "knowledge_gaps" or "practiceQuestions" array.');
      }

      // 5. Post-generation validation against the exact mistakes text the LLM received
      const report = validateGeneratedContent(analysis.practiceQuestions, context.mistakesText);
      if (report.rejectedCount > 0) {
        console.warn(`[AI Engine - Attempt Analysis] Rejected ${report.rejectedCount} practice question(s): ${report.errors.join(' | ')}`);
      }
      if (report.validItems.length === 0) throw new Error('All LLM practice questions failed post-generation validation.');

      // 6. Drop malformed gaps and any material that is not offered or does not exist in the database
      const knowledgeGaps = await this.groundKnowledgeGaps(analysis.knowledge_gaps, context.materials);
      if (knowledgeGaps.length === 0) throw new Error('No valid knowledge gaps in LLM response.');

      // 7. Keep up to 3 valid LLM questions and top up with fallback questions to reach exactly 3
      const llmQuestions = report.validItems
        .slice(0, PRACTICE_QUESTION_COUNT)
        .map(q => ({ ...q, difficulty: 'NORMAL' as const, source: 'LLM_PRIMARY' as const }));
      const topUp = buildAttemptFallback(context).practiceQuestions.slice(0, PRACTICE_QUESTION_COUNT - llmQuestions.length);

      await this.logUsage(userId, payload.attemptId, telemetry, true);
      const result: AttemptAnalysisResult = {
        knowledge_gaps: knowledgeGaps,
        practiceQuestions: [...llmQuestions, ...topUp],
        source: 'LLM_PRIMARY',
        fromCache: false,
      };
      // 8. Cache only successful LLM diagnoses; fallbacks stay uncached so a later retry can reach the LLM
      await this.cacheAnalysis(payload.attemptId, result);
      return result;
    } catch (error: any) {
      // 9. Resilience: never fail the request on AI errors, serve DB-backed fallback instead
      console.warn(`[AI Engine - Attempt Analysis] Falling back for attempt ${payload.attemptId}:`, error?.message ?? error);
      await this.logUsage(userId, payload.attemptId, telemetry, false, error?.message);
      return buildAttemptFallback(context);
    }
  }

  /**
   * Loads the attempt, its quiz content (snapshot first, live quiz for legacy attempts),
   * the incorrectly answered questions, the course materials and the cache.
   * @param userId - Authenticated learner ID (attempt owner).
   * @param attemptId - Attempt ID.
   * @returns The analysis context, or null when the attempt is missing or owned by another user.
   */
  private async loadAttemptContext(userId: string, attemptId: string): Promise<AttemptContext | null> {
    const attempt = await this.submissionRepository.findAttemptById(attemptId);
    if (!attempt || attempt.userId !== userId) return null;

    // Prefer the immutable snapshot frozen at submission; only legacy attempts read the live quiz
    const snapshot = parseQuizSnapshot(attempt.snapshotData);
    const record = snapshot ? null : await this.quizRepository.findQuizById(attempt.quizId);
    if (!snapshot && !record) return null;
    const quiz = snapshot ? quizFromSnapshot(snapshot) : quizFromRecord(record!);

    // Frozen responses survive question deletions (their Result rows cascade); older snapshots use the rows
    const graded = snapshot?.responses ?? attempt.results;
    const wrongIds = new Set(graded.filter(r => !r.isCorrect).map(r => r.questionId));
    const selectedById = new Map(graded.map(r => [r.questionId, r.selectedOptionId]));
    const wrongQuestions = quiz.questions.filter(q => wrongIds.has(q.id));
    const mistakesText = buildMistakesText(wrongQuestions, selectedById);

    // Course materials always come from the live course, so recommendations point to existing content
    const courseId = attempt.quiz?.courseId ?? null;
    const [documents, decks] = courseId
      ? await Promise.all([
          this.documentRepository.findDocumentsByCourseId(courseId),
          this.flashcardRepository.findDecksByCourseId(courseId),
        ])
      : [[], []];
    const materials: RecommendedMaterial[] = [
      ...documents.map(d => ({ id: d.id, kind: 'DOCUMENT' as const, title: d.title })),
      ...decks.map(d => ({ id: d.id, kind: 'FLASHCARD_DECK' as const, title: d.title })),
    ];

    return { quiz, wrongQuestions, mistakesText, materials, cachedAnalysisJson: attempt.aiAnalysisJson };
  }

  /**
   * Normalizes LLM knowledge gaps and resolves their material IDs into enriched materials
   * that were offered in the prompt and still exist in the database.
   * @param rawGaps - Knowledge gaps returned by the LLM.
   * @param materials - Course materials offered in the prompt.
   * @returns Well-formed knowledge gaps with verified `{ id, kind, title }` materials.
   */
  private async groundKnowledgeGaps(rawGaps: unknown[], materials: RecommendedMaterial[]): Promise<KnowledgeGap[]> {
    const materialById = new Map(materials.map(m => [m.id, m]));
    const gaps = rawGaps
      .filter((g): g is RawKnowledgeGap => !!g && typeof (g as any).concept === 'string' && typeof (g as any).description === 'string')
      .map(g => ({
        concept: g.concept,
        description: g.description,
        ids: [...new Set(Array.isArray(g.relatedMaterialIds) ? g.relatedMaterialIds : [])]
          .filter((id): id is string => typeof id === 'string' && materialById.has(id)),
      }));

    // Split candidate IDs by material kind and confirm each one in its own repository
    const candidateIds = [...new Set(gaps.flatMap(g => g.ids))];
    const idsOfKind = (kind: RecommendedMaterial['kind']) => candidateIds.filter(id => materialById.get(id)!.kind === kind);
    const [existingDocs, existingDecks] = await Promise.all([
      this.documentRepository.findExistingDocumentIds(idsOfKind('DOCUMENT')),
      this.flashcardRepository.findExistingDeckIds(idsOfKind('FLASHCARD_DECK')),
    ]);
    const verifiedIds = new Set([...existingDocs, ...existingDecks]);

    return gaps.map(g => ({
      concept: g.concept,
      description: g.description,
      relatedMaterials: g.ids.filter(id => verifiedIds.has(id)).map(id => materialById.get(id)!),
    }));
  }

  /**
   * Persists a diagnosis into Attempt.aiAnalysisJson without ever failing the analysis.
   * @param attemptId - Analyzed attempt ID.
   * @param result - Diagnosis to cache.
   */
  private async cacheAnalysis(attemptId: string, result: AttemptAnalysisResult): Promise<void> {
    try {
      const { fromCache: _omit, ...payload } = result;
      await this.submissionRepository.saveAiAnalysis(attemptId, JSON.stringify(payload));
    } catch (error: any) {
      console.warn(`[AI Engine - Attempt Analysis] Failed to cache analysis for attempt ${attemptId}:`, error?.message ?? error);
    }
  }

  /**
   * Persists an AILog telemetry row without ever failing the analysis.
   * @param userId - Authenticated learner ID.
   * @param attemptId - Analyzed attempt ID.
   * @param telemetry - Token counts and Gemini latency of the call.
   * @param isSuccess - Whether the LLM path produced the response.
   * @param errorMessage - Failure reason when isSuccess is false.
   */
  private async logUsage(
    userId: string,
    attemptId: string,
    telemetry: LlmTelemetry,
    isSuccess: boolean,
    errorMessage?: string,
  ): Promise<void> {
    try {
      await this.usageAndLogRepository.createLog({
        userId,
        actionType: 'ATTEMPT_ANALYSIS',
        inputSummary: `attemptId=${attemptId}`,
        inputTokenCount: telemetry.inputTokens,
        outputTokenCount: telemetry.outputTokens,
        isSuccess,
        errorMessage,
        providerModel: GEMINI_MODEL,
        latencyMs: telemetry.latencyMs,
        generationSource: isSuccess ? 'LLM_PRIMARY' : 'FALLBACK_CACHE',
      });
    } catch (error: any) {
      // Telemetry is best-effort and must not break the learner's request
      console.warn('[AI Engine - Attempt Analysis] Failed to write AILog:', error?.message ?? error);
    }
  }
}
