import { UsageAndLogModule } from "./UsageAndLogModule";
import { GeminiClient } from "./GeminiClient";
import { LLMJudgeModule } from "./LLMJudgeModule";
import { UsageAndLogRepository } from "../repositories/UsageAndLogRepository";
import { GEMINI_MODEL, MIN_LLM_CALL_MS, PER_CALL_TIMEOUT_MS, REQUEST_BUDGET_MS, RETRY_CONTEXT_WORDS } from "../ai.config";
import {
  chunkSourceText,
  compressContext,
  sanitizeJsonResponse,
  validateGeneratedContent,
} from "../utils/aiResponse.util";
import {
  buildDistractorPrompt, buildFallbackQuestions, buildQuizPrompt, deduplicateQuestions, filterDistractors, parseQuestionArray,
  planMicroBatches, resolveDistractorCount, toBatchResult, weakestSource,
} from "./contentGenerator.helpers";
import {
  BatchResult, DistractorRequest, DistractorResult, GenerationBatch, GenerationSource,
  QuizGenRequest, QuizGenerationResult, TextChunk,
} from "../ai.types";

/**
 * Orchestrates quiz and distractor generation with chunking, micro-batching,
 * timeout protection, 3-tier fallback and grounding validation.
 */
export class ContentGeneratorModule {
  /**
   * @param geminiClient - Shared Gemini client (injectable for testing).
   * @param usageAndLogRepository - AILog telemetry persistence.
   * @param llmJudgeModule - Asynchronous LLM-as-a-Judge evaluator (shares the client and repository by default).
   * @param usageAndLogModule - Quota guard and usage recorder.
   */
  constructor(
    private readonly geminiClient: GeminiClient = new GeminiClient(),
    private readonly usageAndLogRepository: UsageAndLogRepository = new UsageAndLogRepository(),
    private readonly llmJudgeModule: LLMJudgeModule = new LLMJudgeModule(undefined, geminiClient, usageAndLogRepository),
    private readonly usageAndLogModule: UsageAndLogModule = new UsageAndLogModule(usageAndLogRepository),
  ) {}

  /**
   * Generates Bloom-aligned multiple-choice questions grounded in the source text.
   * @param userId - Authenticated user ID (for quota and telemetry).
   * @param payload - Source text, question count and difficulty.
   * @returns Grounded questions, always resolved within REQUEST_BUDGET_MS.
   */
  async generateQuiz(userId: string, payload: QuizGenRequest): Promise<QuizGenerationResult> {
    // 0. Enforce quota before any request is sent to Gemini (403 blocked, 429 exhausted)
    await this.usageAndLogModule.assertQuotaAvailable(userId);
    const startedAt = performance.now();
    const deadline = Date.now() + REQUEST_BUDGET_MS;

    // 1. Chunk the source, plan micro-batches and run them in parallel through the fallback chain
    const chunks = chunkSourceText(payload.sourceText);
    const batches = this.planMicroBatches(chunks, payload.numberOfQuestions, payload.difficulty);
    const batchResults = await this.runBatchesInParallel(batches, deadline);

    // 2. Merge grounded batches, then drop exact/near-duplicate stems across batches
    const { questions: allQuestions, duplicateCount } = deduplicateQuestions(batchResults.flatMap((b) => b.questions));
    const rejectedCount = batchResults.reduce((sum, b) => sum + b.rejectedCount, 0) + duplicateCount;

    // 3. Record end-to-end telemetry in AILog
    const latencyMs = Math.round(performance.now() - startedAt);
    const generationLogId = await this.logQuizGeneration(userId, payload, batchResults, latencyMs);

    // 3b. Charge quota only when an LLM tier produced questions (pure Tier 3 responses are free)
    const llmBatches = batchResults.filter((b) => b.source !== "FALLBACK_CACHE" && b.questions.length > 0);
    if (llmBatches.length > 0) {
      const tokens = batchResults.reduce((sum, b) => sum + b.inputTokenCount + b.outputTokenCount, 0);
      await this.usageAndLogModule.consumeQuota(userId, tokens);
    }

    // 4. Fire-and-forget quality evaluation (never awaited, never affects the response)
    if (generationLogId && allQuestions.length > 0) {
      void this.llmJudgeModule.evaluateGenerationFireAndForget(
        userId, generationLogId, "QUIZ_DRAFT", null, JSON.stringify(allQuestions), payload.sourceText,
      );
    }

    return {
      questions: allQuestions,
      requestedCount: payload.numberOfQuestions,
      generatedCount: allQuestions.length,
      usedFallback: batchResults.some((b) => b.source !== "LLM_PRIMARY"),
      rejectedCount,
      duplicateCount,
      latencyMs,
    };
  }

  /**
   * Generates plausible distractors for an existing question.
   * @param userId - Authenticated user ID.
   * @param payload - Question, correct answer and optional source context.
   * @returns Clean distractors produced by the primary LLM tier.
   * @throws HttpError 400 on invalid input, 403/429 on quota violations; Error on LLM failure or timeout.
   */
  async generateDistractors(userId: string, payload: DistractorRequest): Promise<DistractorResult> {
    const count = resolveDistractorCount(payload);

    // 1. Enforce quota before any request is sent to Gemini
    await this.usageAndLogModule.assertQuotaAvailable(userId);

    // 2. Keep the optional context small so the call stays fast
    const sourceText = payload.sourceText ? compressContext(payload.sourceText, RETRY_CONTEXT_WORDS) : undefined;
    const prompt = buildDistractorPrompt({ ...payload, sourceText }, count);
    const usage = { inputTokens: 0, outputTokens: 0, latencyMs: undefined as number | undefined };
    const logBase = {
      userId,
      actionType: "DISTRACTOR_GEN" as const,
      inputSummary: `distractors=${count}; context=${sourceText ? "yes" : "no"}`,
      providerModel: GEMINI_MODEL,
    };

    try {
      // 3. Call Gemini with a hard timeout, then sanitize and filter the options
      const result = await this.geminiClient.callGeminiWithTimeout(prompt, PER_CALL_TIMEOUT_MS);
      Object.assign(usage, { inputTokens: result.inputTokens, outputTokens: result.outputTokens, latencyMs: result.latencyMs });
      const distractors = filterDistractors(sanitizeJsonResponse(result.text), payload.correctAnswer, count);
      if (distractors.length === 0) throw new Error("No usable distractors after filtering.");

      // 4. Record telemetry and consume quota only on success
      await this.usageAndLogModule.recordUsage({
        ...logBase, inputTokenCount: usage.inputTokens, outputTokenCount: usage.outputTokens,
        isSuccess: true, latencyMs: usage.latencyMs, generationSource: "LLM_PRIMARY",
      });
      return { distractors, source: "LLM_PRIMARY" };
    } catch (error: any) {
      await this.usageAndLogModule.recordUsage({
        ...logBase, inputTokenCount: usage.inputTokens, outputTokenCount: usage.outputTokens,
        isSuccess: false, errorMessage: String(error?.message ?? error).slice(0, 2000), latencyMs: usage.latencyMs,
      });
      throw error;
    }
  }

  /**
   * Distributes the requested question count across chunks in micro-batches.
   * @param chunks - Semantic chunks of the source text.
   * @param totalQuestions - Number of questions requested by the user.
   * @param difficulty - Bloom level applied to every batch.
   * @returns Micro-batches of at most MAX_QUESTIONS_PER_BATCH questions.
   */
  planMicroBatches(chunks: TextChunk[], totalQuestions: number, difficulty: GenerationBatch["difficulty"]): GenerationBatch[] {
    return planMicroBatches(chunks, totalQuestions, difficulty);
  }

  /**
   * Executes all micro-batches concurrently with Promise.allSettled so one
   * failing batch never rejects the whole request.
   * @param batches - Planned micro-batches.
   * @param deadline - Absolute epoch (ms) after which no new LLM call may start.
   * @returns Results of every batch that settled successfully.
   */
  async runBatchesInParallel(batches: GenerationBatch[], deadline: number): Promise<BatchResult[]> {
    const settled = await Promise.allSettled(batches.map((batch) => this.callWithFallback(batch, deadline)));
    const results: BatchResult[] = [];
    settled.forEach((result) => {
      if (result.status === "fulfilled") results.push(result.value);
      else console.warn("[AI Engine] A micro-batch failed to generate:", result.reason);
    });
    return results;
  }

  /**
   * Runs one batch through the 3-tier fallback chain. A tier is accepted only when at
   * least one of its questions passes schema and grounding validation against the chunk.
   * Tier 1 (LLM_PRIMARY) uses the full chunk, Tier 2 (LLM_RETRY) a compressed context, and
   * Tier 3 (FALLBACK_CACHE) needs no LLM; LLM tiers are skipped when the budget is too short.
   * @param batch - Micro-batch to generate.
   * @param deadline - Absolute epoch (ms) bounding the whole request.
   * @returns The batch result from the first tier that succeeds (never rejects).
   */
  async callWithFallback(batch: GenerationBatch, deadline: number): Promise<BatchResult> {
    const tiers: { source: GenerationSource; context: string }[] = [
      { source: "LLM_PRIMARY", context: batch.chunk.text },
      { source: "LLM_RETRY", context: compressContext(batch.chunk.text, RETRY_CONTEXT_WORDS) },
    ];
    const usage = { inputTokens: 0, outputTokens: 0, latencyMs: 0, rejectedCount: 0 };

    for (const tier of tiers) {
      const remaining = deadline - Date.now();
      if (remaining < MIN_LLM_CALL_MS) break;
      try {
        const result = await this.geminiClient.callGeminiWithTimeout(
          buildQuizPrompt(batch, tier.context),
          Math.min(remaining, PER_CALL_TIMEOUT_MS),
        );
        usage.inputTokens += result.inputTokens;
        usage.outputTokens += result.outputTokens;
        usage.latencyMs += result.latencyMs;

        const report = validateGeneratedContent(parseQuestionArray(result.text, tier.source), batch.chunk.text);
        usage.rejectedCount += report.rejectedCount;
        if (report.rejectedCount > 0) {
          console.warn(`[AI Engine - Batch ${batch.batchIndex}] ${tier.source} rejected ${report.rejectedCount}: ${report.errors.join(" | ")}`);
        }
        if (report.validItems.length === 0) throw new Error("All generated questions failed validation.");

        return toBatchResult(batch, report.validItems.slice(0, batch.questionCount), tier.source, usage);
      } catch (error: any) {
        console.warn(`[AI Engine - Batch ${batch.batchIndex}] ${tier.source} failed:`, error?.message ?? error);
      }
    }

    // Tier 3: deterministic fallback, still passed through the same validation
    const report = validateGeneratedContent(buildFallbackQuestions(batch), batch.chunk.text);
    return toBatchResult(batch, report.validItems, "FALLBACK_CACHE", usage);
  }

  /**
   * Persists one QUIZ_GEN AILog row aggregating all batches, without ever failing the request.
   * @param userId - Authenticated user ID.
   * @param payload - Original generation request.
   * @param batchResults - Settled batch results.
   * @param latencyMs - End-to-end request latency in milliseconds.
   * @returns The created AILog ID (generationLogId), or null when telemetry could not be written.
   */
  private async logQuizGeneration(
    userId: string,
    payload: QuizGenRequest,
    batchResults: BatchResult[],
    latencyMs: number,
  ): Promise<string | null> {
    const isSuccess = batchResults.some((b) => b.questions.length > 0);
    const generationSource = isSuccess ? weakestSource(batchResults) : undefined;
    try {
      const log = await this.usageAndLogRepository.createLog({
        userId,
        actionType: "QUIZ_GEN",
        inputSummary: `questions=${payload.numberOfQuestions}; difficulty=${payload.difficulty}; chars=${payload.sourceText.length}`,
        inputTokenCount: batchResults.reduce((sum, b) => sum + b.inputTokenCount, 0),
        outputTokenCount: batchResults.reduce((sum, b) => sum + b.outputTokenCount, 0),
        isSuccess,
        errorMessage: isSuccess ? undefined : "No micro-batch produced questions.",
        providerModel: GEMINI_MODEL,
        latencyMs,
        generationSource,
      });
      return log.id;
    } catch (error: any) {
      // Telemetry is best-effort and must not break the generation response
      console.warn("[AI Engine] Failed to write AILog:", error?.message ?? error);
      return null;
    }
  }
}
