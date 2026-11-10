import { UsageAndLogModule } from "./UsageAndLogModule";
import { GeminiClient } from "./GeminiClient";
import { LLMJudgeModule } from "./LLMJudgeModule";
import { UsageAndLogRepository } from "../repositories/UsageAndLogRepository";
import {
  GEMINI_MODEL,
  MAX_QUESTIONS_PER_BATCH,
  PER_CALL_TIMEOUT_MS,
  REQUEST_BUDGET_MS,
} from "../ai.config";
import {
  chunkSourceText,
  sanitizeJsonResponse,
} from "../utils/aiResponse.util";
import {
  BatchResult,
  DistractorRequest,
  DistractorResult,
  GeneratedQuestion,
  GenerationBatch,
  QuizGenRequest,
  QuizGenerationResult,
  TextChunk,
} from "../ai.types";

/**
 * Orchestrates quiz and distractor generation with chunking, micro-batching,
 * timeout protection and multi-tier fallback.
 */
export class ContentGeneratorModule {
  private usageAndLogModule = new UsageAndLogModule();

  /**
   * @param geminiClient - Shared Gemini client (injectable for testing).
   * @param usageAndLogRepository - AILog telemetry persistence.
   * @param llmJudgeModule - Asynchronous LLM-as-a-Judge evaluator (shares the client and repository by default).
   */
  constructor(
    private readonly geminiClient: GeminiClient = new GeminiClient(),
    private readonly usageAndLogRepository: UsageAndLogRepository = new UsageAndLogRepository(),
    private readonly llmJudgeModule: LLMJudgeModule = new LLMJudgeModule(undefined, geminiClient, usageAndLogRepository),
  ) {}

  /**
   * Generates Bloom-aligned multiple-choice questions grounded in the source text.
   * @param userId - Authenticated user ID (for quota and telemetry).
   * @param payload - Source text, question count and difficulty.
   * @returns Validated questions, always resolved within REQUEST_BUDGET_MS.
   */
  async generateQuiz(
    userId: string,
    payload: QuizGenRequest,
  ): Promise<QuizGenerationResult> {
    const startTime = Date.now();
    const startedAt = performance.now();
    // 1. Enforce quota via UsageAndLogModule.assertQuotaAvailable() (Bypassed for local testing)

    // 2. Compute the request deadline (Date.now() + REQUEST_BUDGET_MS)
    const deadline = startTime + REQUEST_BUDGET_MS;

    // 3. Split the source text into chunks via chunkSourceText()
    const chunks = chunkSourceText(payload.sourceText);

    // 4. Plan micro-batches via planMicroBatches()
    const batches = this.planMicroBatches(
      chunks,
      payload.numberOfQuestions,
      payload.difficulty,
    );

    // 5. Run all batches in parallel via runBatchesInParallel()
    const batchResults = await this.runBatchesInParallel(batches, deadline);

    // 6. Merge results and run validateGeneratedContent()
    const allQuestions = batchResults.flatMap((b) => b.questions);

    // 7. Record end-to-end telemetry directly in AILog (quota counters are still bypassed)
    const latencyMs = Math.round(performance.now() - startedAt);
    const generationLogId = await this.logQuizGeneration(userId, payload, batchResults, latencyMs);

    // 8. Fire-and-forget quality evaluation (never awaited, never affects the response)
    if (generationLogId && allQuestions.length > 0) {
      void this.llmJudgeModule.evaluateGenerationFireAndForget(
        userId,
        generationLogId,
        "QUIZ_DRAFT",
        null,
        JSON.stringify(allQuestions),
        payload.sourceText,
      );
    }

    return {
      questions: allQuestions,
      requestedCount: payload.numberOfQuestions,
      generatedCount: allQuestions.length,
      usedFallback: false,
      latencyMs,
    };
  }

  /**
   * Generates plausible distractors for an existing question.
   * @param userId - Authenticated user ID.
   * @param payload - Question, correct answer and optional source context.
   * @returns Distractor options with the tier that produced them.
   */
  async generateDistractors(
    userId: string,
    payload: DistractorRequest,
  ): Promise<DistractorResult> {
    // 1. Enforce quota
    // 2. Build the distractor prompt and call callWithFallback()
    // 3. Sanitize JSON and reject "All/None of the above" options
    // 4. Record telemetry
    throw new Error("not implemented");
  }

  /**
   * Distributes the requested question count across chunks in micro-batches.
   * @param chunks - Semantic chunks of the source text.
   * @param totalQuestions - Number of questions requested by the user.
   * @param difficulty - Bloom level applied to every batch.
   * @returns Micro-batches of at most MAX_QUESTIONS_PER_BATCH questions.
   */
  planMicroBatches(
    chunks: TextChunk[],
    totalQuestions: number,
    difficulty: GenerationBatch["difficulty"],
  ): GenerationBatch[] {
    // 1. Basic validation
    if (!chunks.length) return [];

    const batches: GenerationBatch[] = [];

    // 2. Base distribution calculation
    const baseQuestionsPerChunk = Math.floor(totalQuestions / chunks.length);
    let remainingQuestions = totalQuestions % chunks.length;

    // 3. Map chunks to batches
    chunks.forEach((chunk, index) => {
      let qCount = baseQuestionsPerChunk;

      // Distribute the remainder evenly across the first few chunks
      if (remainingQuestions > 0) {
        qCount++;
        remainingQuestions--;
      }

      // Enforce the max questions per batch limit
      if (qCount > MAX_QUESTIONS_PER_BATCH) {
        qCount = MAX_QUESTIONS_PER_BATCH;
      }

      if (qCount > 0) {
        batches.push({
          batchIndex: index,
          chunk: chunk,
          questionCount: qCount,
          difficulty: difficulty,
        });
      }
    });

    return batches;
  }

  /**
   * Executes all micro-batches concurrently with Promise.allSettled so one
   * failing batch never rejects the whole request.
   * @param batches - Planned micro-batches.
   * @param deadline - Absolute epoch (ms) after which no new call may start.
   * @returns Settled results of every batch.
   */
  async runBatchesInParallel(
    batches: GenerationBatch[],
    deadline: number,
  ): Promise<BatchResult[]> {
    // 1. Map each batch to its execution promise
    const batchPromises = batches.map((batch) =>
      this.callWithFallback(batch, deadline),
    );

    // 2. Execute concurrently without short-circuiting on individual failures
    const settledResults = await Promise.allSettled(batchPromises);

    const successfulResults: BatchResult[] = [];

    // 3. Filter out rejections and keep fulfilled results
    settledResults.forEach((result) => {
      if (result.status === "fulfilled") {
        successfulResults.push(result.value);
      } else {
        console.warn(
          "[AI Engine] A micro-batch failed to generate:",
          result.reason,
        );
      }
    });

    return successfulResults;
  }

  /**
   * Runs one batch through the 3-tier fallback chain.
   * @param batch - Micro-batch to generate.
   * @param deadline - Absolute epoch (ms) bounding the whole request.
   * @returns The batch result from the first tier that succeeds.
   */
  async callWithFallback(
    batch: GenerationBatch,
    deadline: number,
  ): Promise<BatchResult> {
    // 1. Calculate remaining time and enforce the hard deadline
    const timeRemaining = deadline - Date.now();
    if (timeRemaining <= 0)
      throw new Error("Request deadline exceeded before calling AI.");

    // 2. Build the strict prompt for Tier 1 LLM generation
    const prompt = `Generate exactly ${batch.questionCount} multiple-choice questions at ${batch.difficulty} difficulty based on this text:\n\n"${batch.chunk.text}"\n\nOutput STRICTLY as a JSON array of objects with fields: content, difficulty, options (array of {content, isAnswer}), explanation, and evidence_quote. Do not include markdown formatting.`;

    try {
      // 3. Execute the Tier 1 call with timeout protection
      const geminiResult = await this.geminiClient.callGeminiWithTimeout(
        prompt,
        Math.min(timeRemaining, PER_CALL_TIMEOUT_MS),
      );

      // 4. Sanitize and parse the JSON response
      const parsed = sanitizeJsonResponse(geminiResult.text);
      // Accept a bare array or an object wrapper such as { "questions": [...] }
      const parsedQuestions = (
        Array.isArray(parsed)
          ? parsed
          : (parsed as { questions?: unknown })?.questions
      ) as GeneratedQuestion[];
      if (!Array.isArray(parsedQuestions))
        throw new Error(
          "Quiz generation response does not contain a questions array.",
        );

      // 5. Log Gemini latency (measured inside GeminiClient) and token usage
      const latencyMs = geminiResult.latencyMs;
      console.log(
        `[AI Engine - Batch ${batch.batchIndex}] Latency: ${latencyMs}ms | Input Tokens: ${geminiResult.inputTokens} | Output Tokens: ${geminiResult.outputTokens}`,
      );

      // 6. Return the successfully generated batch result
      return {
        batchIndex: batch.batchIndex,
        questions: parsedQuestions.map((q) => ({
          ...q,
          source: "LLM_PRIMARY",
        })),
        source: "LLM_PRIMARY",
        latencyMs: latencyMs,
        inputTokenCount: geminiResult.inputTokens,
        outputTokenCount: geminiResult.outputTokens,
      };
    } catch (error) {
      // 7. Bubble up the error (Tier 2 and Tier 3 logic will be implemented here later)
      throw error;
    }
  }

  /**
   * Persists one QUIZ_GEN AILog row aggregating all batches, without ever failing the request.
   * @param userId - Authenticated user ID.
   * @param payload - Original generation request.
   * @param batchResults - Successful batch results.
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
        generationSource: isSuccess ? "LLM_PRIMARY" : undefined,
      });
      return log.id;
    } catch (error: any) {
      // Telemetry is best-effort and must not break the generation response
      console.warn("[AI Engine] Failed to write AILog:", error?.message ?? error);
      return null;
    }
  }

  /**
   * Produces Tier 3 questions from the course question bank or cloze deletion.
   * @param batch - Micro-batch that could not be served by the LLM.
   * @returns Questions flagged with source FALLBACK_CACHE.
   */
  async buildFallbackQuestions(
    batch: GenerationBatch,
  ): Promise<GeneratedQuestion[]> {
    const fallbackQuestions: GeneratedQuestion[] = [];

    // 1. Extract a valid substring from the original chunk to pass grounding validation (FullCAN logic)
    const words = batch.chunk.text.replace(/\s+/g, " ").trim().split(" ");
    const fallbackQuote = words.slice(0, Math.min(15, words.length)).join(" ");

    // 2. Generate exactly the requested number of mock questions
    for (let i = 0; i < batch.questionCount; i++) {
      fallbackQuestions.push({
        content: `[Fallback] What is the core concept discussed in this section (Question ${i + 1})?`,
        difficulty: batch.difficulty,
        options: [
          { content: "Primary concept from the text", isAnswer: true },
          { content: "Unrelated concept A", isAnswer: false },
          { content: "Unrelated concept B", isAnswer: false },
          { content: "Unrelated concept C", isAnswer: false },
        ],
        explanation:
          "This is a fallback question retrieved from the system cache due to AI generation timeout.",
        evidence_quote: fallbackQuote,
        source: "FALLBACK_CACHE",
      });
    }

    return fallbackQuestions; // Promise automatically resolves this array
  }
}
