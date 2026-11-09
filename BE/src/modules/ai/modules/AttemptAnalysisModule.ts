import { GeminiClient } from './GeminiClient';
import { GEMINI_MODEL, PER_CALL_TIMEOUT_MS } from '../ai.config';
import { sanitizeJsonResponse, validateGeneratedContent } from '../utils/aiResponse.util';
import { AnalyzeAttemptRequest, AttemptAnalysisResult, GeneratedQuestion, KnowledgeGap } from '../ai.types';
import { UsageAndLogRepository } from '../repositories/UsageAndLogRepository';
import { SubmissionRepository } from '../../content/repositories/SubmissionRepository';
import { QuizRepository } from '../../content/repositories/QuizRepository';
import { DocumentRepository } from '../../content/repositories/DocumentRepository';
import { FlashcardRepository } from '../../content/repositories/FlashcardRepository';

/** Number of practice questions returned for every analysis. */
const PRACTICE_QUESTION_COUNT = 3;

type QuizRecord = NonNullable<Awaited<ReturnType<QuizRepository['findQuizById']>>>;
type QuizQuestion = QuizRecord['questions'][number];

/** A course material (document or flashcard deck) offered to the LLM for recommendation. */
interface CourseMaterial {
  id: string;
  kind: 'DOCUMENT' | 'FLASHCARD_DECK';
  title: string;
}

/** Real data loaded from the database for one attempt analysis. */
interface AttemptContext {
  quiz: QuizRecord;
  wrongQuestions: QuizQuestion[];
  mistakesText: string;
  materials: CourseMaterial[];
}

/** Token usage and latency of the Gemini call; latency is absent when no response arrived. */
interface LlmTelemetry {
  inputTokens: number;
  outputTokens: number;
  latencyMs?: number;
}

/**
 * Student Adaptive Learning Advisor: diagnoses knowledge gaps from quiz attempts
 * and produces grounded, targeted practice questions with a database-backed fallback.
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
   * @param userId - Authenticated learner ID.
   * @param payload - Attempt ID to analyze.
   * @returns Knowledge gaps mapped to verified course materials and 3 practice questions.
   */
  async analyzeAttempt(userId: string, payload: AnalyzeAttemptRequest): Promise<AttemptAnalysisResult> {
    // 1. Load real attempt data; a database failure degrades to an empty fallback instead of a 5xx
    let context: AttemptContext | null;
    try {
      context = await this.loadAttemptContext(userId, payload.attemptId);
    } catch (error: any) {
      console.warn(`[AI Engine - Attempt Analysis] DB lookup failed for attempt ${payload.attemptId}:`, error?.message ?? error);
      return this.buildFallback(null);
    }
    if (!context) throw new Error('Attempt not found or access denied.');
    if (context.wrongQuestions.length === 0) {
      return { knowledge_gaps: [], practiceQuestions: [], source: 'FALLBACK_CACHE' };
    }

    const telemetry: LlmTelemetry = { inputTokens: 0, outputTokens: 0 };
    try {
      // 2. Call Gemini with hard timeout protection (AbortController inside GeminiClient)
      const geminiResult = await this.geminiClient.callGeminiWithTimeout(this.buildPrompt(context), PER_CALL_TIMEOUT_MS);
      telemetry.inputTokens = geminiResult.inputTokens;
      telemetry.outputTokens = geminiResult.outputTokens;
      telemetry.latencyMs = geminiResult.latencyMs;

      // 3. Parse the response as a single JSON object
      const parsed = sanitizeJsonResponse(geminiResult.text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Attempt analysis response must be a JSON object.');
      }
      const analysis = parsed as Partial<AttemptAnalysisResult>;
      if (!Array.isArray(analysis.knowledge_gaps) || !Array.isArray(analysis.practiceQuestions)) {
        throw new Error('Invalid attempt analysis structure: missing "knowledge_gaps" or "practiceQuestions" array.');
      }

      // 4. Post-generation validation against the exact mistakes text the LLM received
      const report = validateGeneratedContent(analysis.practiceQuestions, context.mistakesText);
      if (report.rejectedCount > 0) {
        console.warn(`[AI Engine - Attempt Analysis] Rejected ${report.rejectedCount} practice question(s): ${report.errors.join(' | ')}`);
      }
      if (report.validItems.length === 0) throw new Error('All LLM practice questions failed post-generation validation.');

      // 5. Drop malformed gaps and any material ID that is not offered or does not exist in the database
      const knowledgeGaps = await this.groundKnowledgeGaps(analysis.knowledge_gaps, context.materials);
      if (knowledgeGaps.length === 0) throw new Error('No valid knowledge gaps in LLM response.');

      // 6. Keep up to 3 valid LLM questions and top up with fallback questions to reach exactly 3
      const llmQuestions = report.validItems
        .slice(0, PRACTICE_QUESTION_COUNT)
        .map(q => ({ ...q, difficulty: 'NORMAL' as const, source: 'LLM_PRIMARY' as const }));
      const topUp = this.buildFallback(context).practiceQuestions.slice(0, PRACTICE_QUESTION_COUNT - llmQuestions.length);

      await this.logUsage(userId, payload.attemptId, telemetry, true);
      return { knowledge_gaps: knowledgeGaps, practiceQuestions: [...llmQuestions, ...topUp], source: 'LLM_PRIMARY' };
    } catch (error: any) {
      // 7. Resilience: never fail the request on AI errors, serve DB-backed fallback instead
      console.warn(`[AI Engine - Attempt Analysis] Falling back for attempt ${payload.attemptId}:`, error?.message ?? error);
      await this.logUsage(userId, payload.attemptId, telemetry, false, error?.message);
      return this.buildFallback(context);
    }
  }

  /**
   * Loads the attempt, its quiz, the incorrectly answered questions and the course materials.
   * @param userId - Authenticated learner ID (attempt owner).
   * @param attemptId - Attempt ID.
   * @returns The analysis context, or null when the attempt is missing or owned by another user.
   */
  private async loadAttemptContext(userId: string, attemptId: string): Promise<AttemptContext | null> {
    const attempt = await this.submissionRepository.findAttemptById(attemptId);
    if (!attempt || attempt.userId !== userId) return null;
    const quiz = await this.quizRepository.findQuizById(attempt.quizId);
    if (!quiz) return null;

    const wrongIds = new Set(attempt.results.filter(r => !r.isCorrect).map(r => r.questionId));
    const selectedById = new Map(attempt.results.map(r => [r.questionId, r.selectedOptionId]));
    const wrongQuestions = quiz.questions.filter(q => wrongIds.has(q.id));

    // Each mistake line holds the question, the chosen option, the correct option and the reference quote
    const mistakesText = wrongQuestions
      .map((q, i) => {
        const chosen = q.options.find(o => o.id === selectedById.get(q.id))?.content ?? '(no answer)';
        const correct = q.options.filter(o => o.isAnswer).map(o => o.content).join('; ');
        const reference = q.evidenceQuote ?? q.explanation ?? '';
        return `${i + 1}. Question: ${q.content}\nStudent answer: ${chosen}\nCorrect answer: ${correct}\nReference: ${reference}`;
      })
      .join('\n\n');

    const [documents, decks] = quiz.courseId
      ? await Promise.all([
          this.documentRepository.findDocumentsByCourseId(quiz.courseId),
          this.flashcardRepository.findDecksByCourseId(quiz.courseId),
        ])
      : [[], []];
    const materials: CourseMaterial[] = [
      ...documents.map(d => ({ id: d.id, kind: 'DOCUMENT' as const, title: d.title })),
      ...decks.map(d => ({ id: d.id, kind: 'FLASHCARD_DECK' as const, title: d.title })),
    ];

    return { quiz, wrongQuestions, mistakesText, materials };
  }

  /**
   * Builds the tutor prompt requesting a plain JSON object.
   * @param context - Loaded attempt context.
   * @returns The rendered prompt.
   */
  private buildPrompt(context: AttemptContext): string {
    return `You are an expert tutor. Analyze the student's mistakes in the quiz "${context.quiz.title}" against the available course materials.

Student mistakes:
"""
${context.mistakesText}
"""

Available course materials (JSON): ${JSON.stringify(context.materials)}

Output STRICTLY a single JSON object with exactly two keys:
1. "knowledge_gaps": an array of objects with fields: concept (string), description (string), relatedMaterialIds (array of "id" values chosen ONLY from the available course materials).
2. "practiceQuestions": an array of EXACTLY ${PRACTICE_QUESTION_COUNT} multiple-choice questions, each with fields: content, difficulty (always "NORMAL"), options (array of {content, isAnswer} with exactly one correct answer), explanation, and evidence_quote.
The evidence_quote MUST be copied VERBATIM from the student mistakes text above.

Do not include markdown formatting or any text outside the JSON object.`;
  }

  /**
   * Normalizes LLM knowledge gaps and keeps only material IDs that were offered and exist in the database.
   * @param rawGaps - Knowledge gaps returned by the LLM.
   * @param materials - Course materials offered in the prompt.
   * @returns Well-formed knowledge gaps with verified material IDs.
   */
  private async groundKnowledgeGaps(rawGaps: unknown[], materials: CourseMaterial[]): Promise<KnowledgeGap[]> {
    const kindById = new Map(materials.map(m => [m.id, m.kind]));
    const gaps = rawGaps
      .filter((g): g is KnowledgeGap => !!g && typeof (g as any).concept === 'string' && typeof (g as any).description === 'string')
      .map(g => ({
        concept: g.concept,
        description: g.description,
        relatedMaterialIds: (Array.isArray(g.relatedMaterialIds) ? g.relatedMaterialIds : [])
          .filter((id): id is string => typeof id === 'string' && kindById.has(id)),
      }));

    // Split candidate IDs by material kind and confirm each one in its own repository
    const candidateIds = [...new Set(gaps.flatMap(g => g.relatedMaterialIds))];
    const [existingDocs, existingDecks] = await Promise.all([
      this.documentRepository.findExistingDocumentIds(candidateIds.filter(id => kindById.get(id) === 'DOCUMENT')),
      this.flashcardRepository.findExistingDeckIds(candidateIds.filter(id => kindById.get(id) === 'FLASHCARD_DECK')),
    ]);
    const verifiedIds = new Set([...existingDocs, ...existingDecks]);

    return gaps.map(g => ({ ...g, relatedMaterialIds: g.relatedMaterialIds.filter(id => verifiedIds.has(id)) }));
  }

  /**
   * Builds a fallback analysis from real quiz data, re-serving the missed questions as practice.
   * @param context - Loaded attempt context, or null when the database was unreachable.
   * @returns Up to 3 practice questions and one knowledge gap flagged FALLBACK_CACHE.
   */
  private buildFallback(context: AttemptContext | null): AttemptAnalysisResult {
    if (!context) return { knowledge_gaps: [], practiceQuestions: [], source: 'FALLBACK_CACHE' };

    // Prefer missed questions, then fill with the remaining quiz questions
    const wrongIds = new Set(context.wrongQuestions.map(q => q.id));
    const pool = [...context.wrongQuestions, ...context.quiz.questions.filter(q => !wrongIds.has(q.id))];

    const practiceQuestions: GeneratedQuestion[] = pool
      .filter(q => q.options.some(o => o.isAnswer))
      .slice(0, PRACTICE_QUESTION_COUNT)
      .map(q => ({
        content: q.content,
        difficulty: 'NORMAL',
        options: q.options.map(o => ({ content: o.content, isAnswer: o.isAnswer })),
        explanation: q.explanation ?? 'Review this question from your previous attempt.',
        evidence_quote: q.evidenceQuote ?? q.content,
        source: 'FALLBACK_CACHE',
      }));

    const gap: KnowledgeGap = {
      concept: context.quiz.title,
      description: `Answered ${context.wrongQuestions.length} of ${context.quiz.questions.length} questions incorrectly.`,
      relatedMaterialIds: context.materials.slice(0, 2).map(m => m.id),
    };

    return { knowledge_gaps: [gap], practiceQuestions, source: 'FALLBACK_CACHE' };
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
