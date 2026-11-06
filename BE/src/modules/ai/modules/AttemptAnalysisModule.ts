import { GeminiClient } from './GeminiClient';
import { PER_CALL_TIMEOUT_MS } from '../ai.config';
import { sanitizeJsonResponse, validateGeneratedContent } from '../utils/aiResponse.util';
import { AnalyzeAttemptRequest, AttemptAnalysisResult, GeneratedQuestion, KnowledgeGap } from '../ai.types';

/**
 * Student Adaptive Learning Advisor: diagnoses knowledge gaps from quiz attempts
 * and produces grounded, targeted practice questions with a cached fallback.
 */
export class AttemptAnalysisModule {
  /**
   * @param geminiClient - Shared Gemini client (injectable for testing).
   */
  constructor(private readonly geminiClient: GeminiClient = new GeminiClient()) {}

  /**
   * Diagnoses knowledge gaps from an attempt and produces adaptive practice.
   * @param userId - Authenticated learner ID.
   * @param payload - Attempt ID to analyze.
   * @returns Knowledge gaps mapped to course materials and 3 practice questions.
   */
  async analyzeAttempt(userId: string, payload: AnalyzeAttemptRequest): Promise<AttemptAnalysisResult> {
    // 1. Mock data (TODO: replace with SubmissionRepository / DocumentRepository lookups)
    const studentMistakes =
      'The student answered 3 of 4 questions about "Polymorphism in OOP" incorrectly: ' +
      'confused method overloading with method overriding, could not explain dynamic dispatch, ' +
      'and assumed a base-class reference cannot call an overridden subclass method.';
    const courseMaterials = ['doc-oop-polymorphism-01', 'doc-oop-inheritance-02', 'flashcard-oop-dispatch-03'];

    try {
      // 2. Build the tutor prompt requesting a plain JSON object
      const prompt = `You are an expert programming tutor. Analyze the student's mistakes against the available course materials.

Student mistakes (attempt ${payload.attemptId}):
"${studentMistakes}"

Available course material IDs: ${JSON.stringify(courseMaterials)}

Output STRICTLY a single JSON object with exactly two keys:
1. "knowledge_gaps": an array of objects with fields: concept (string), description (string), relatedMaterialIds (array of IDs chosen ONLY from the available course material IDs).
2. "practiceQuestions": an array of EXACTLY 3 multiple-choice questions, each with fields: content, difficulty (always "NORMAL"), options (array of {content, isAnswer} with exactly one correct answer), explanation, and evidence_quote.
The evidence_quote MUST be copied VERBATIM from the student mistakes text above.

Do not include markdown formatting or any text outside the JSON object.`;

      // 3. Call Gemini with hard timeout protection
      const geminiResult = await this.geminiClient.callGeminiWithTimeout(prompt, PER_CALL_TIMEOUT_MS);
      console.log(`[AI Engine - Attempt Analysis] User: ${userId} | Input Tokens: ${geminiResult.inputTokens} | Output Tokens: ${geminiResult.outputTokens}`);

      // 4. Parse the response directly as an object
      const parsed = sanitizeJsonResponse(geminiResult.text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Attempt analysis response must be a JSON object.');
      }
      const analysis = parsed as Partial<AttemptAnalysisResult>;
      if (!Array.isArray(analysis.knowledge_gaps) || !Array.isArray(analysis.practiceQuestions)) {
        throw new Error('Invalid attempt analysis structure: missing "knowledge_gaps" or "practiceQuestions" array.');
      }

      // 5. Post-generation validation against the exact context the LLM received
      const groundingSource = studentMistakes; // TODO: append real material text once repositories are injected
      const report = validateGeneratedContent(analysis.practiceQuestions, groundingSource);
      if (report.rejectedCount > 0) {
        console.warn(`[AI Engine - Attempt Analysis] Rejected ${report.rejectedCount} practice question(s): ${report.errors.join(' | ')}`);
      }
      if (report.validItems.length === 0) {
        throw new Error('All LLM practice questions failed post-generation validation.');
      }

      // 6. Drop hallucinated material IDs from knowledge gaps
      const allowedIds = new Set(courseMaterials);
      const knowledgeGaps: KnowledgeGap[] = analysis.knowledge_gaps
        .filter(g => g && typeof g.concept === 'string' && typeof g.description === 'string')
        .map(g => ({
          ...g,
          relatedMaterialIds: (Array.isArray(g.relatedMaterialIds) ? g.relatedMaterialIds : []).filter(id => allowedIds.has(id)),
        }));
      if (knowledgeGaps.length === 0) throw new Error('No valid knowledge gaps in LLM response.');

      // 7. Keep up to 3 valid LLM questions (difficulty forced to NORMAL), top up with cached ones to reach exactly 3
      const llmQuestions = report.validItems
        .slice(0, 3)
        .map(q => ({ ...q, difficulty: 'NORMAL' as const, source: 'LLM_PRIMARY' as const }));
      const topUp = this.buildAttemptAnalysisFallback(courseMaterials).practiceQuestions.slice(0, 3 - llmQuestions.length);

      return {
        knowledge_gaps: knowledgeGaps,
        practiceQuestions: [...llmQuestions, ...topUp],
        source: 'LLM_PRIMARY',
      };
    } catch (error: any) {
      // 8. Resilience: never fail the request, serve cached analysis instead
      console.warn(`[AI Engine - Attempt Analysis] Falling back to cache for attempt ${payload.attemptId}:`, error?.message ?? error);
      return this.buildAttemptAnalysisFallback(courseMaterials);
    }
  }

  /**
   * Builds a static attempt analysis used when the LLM call fails.
   * @param materialIds - Course material IDs to recommend for review.
   * @returns One knowledge gap and 3 practice questions flagged FALLBACK_CACHE.
   */
  private buildAttemptAnalysisFallback(materialIds: string[]): AttemptAnalysisResult {
    const gap: KnowledgeGap = {
      concept: 'Polymorphism in OOP',
      description: 'Difficulty distinguishing method overloading from overriding and understanding dynamic dispatch.',
      relatedMaterialIds: materialIds.slice(0, 2),
    };

    const questionSeeds = [
      {
        content: 'Which mechanism allows a subclass to provide its own implementation of a base-class method?',
        answer: 'Method overriding',
        distractors: ['Method overloading', 'Encapsulation', 'Method hiding'],
      },
      {
        content: 'When is the overridden method to execute resolved in dynamic dispatch?',
        answer: 'At runtime',
        distractors: ['At compile time', 'At link time', 'When the class is declared'],
      },
      {
        content: 'What does method overloading require?',
        answer: 'Same method name with different parameter lists',
        distractors: ['A subclass relationship', 'Different return types only', 'The virtual keyword'],
      },
    ];

    const practiceQuestions: GeneratedQuestion[] = questionSeeds.map(seed => ({
      content: `[Fallback] ${seed.content}`,
      difficulty: 'NORMAL',
      options: [
        { content: seed.answer, isAnswer: true },
        ...seed.distractors.map(d => ({ content: d, isAnswer: false })),
      ],
      explanation: 'Cached practice question served because AI analysis was unavailable.',
      evidence_quote: 'Polymorphism in OOP',
      source: 'FALLBACK_CACHE',
    }));

    return { knowledge_gaps: [gap], practiceQuestions, source: 'FALLBACK_CACHE' };
  }
}
