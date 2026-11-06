import { GoogleGenerativeAI } from '@google/generative-ai';
import { GEMINI_MODEL, GENERATION_CONFIG, PER_CALL_TIMEOUT_MS } from '../ai.config';

/** Raw text output and token usage of one Gemini call. */
export interface GeminiCallResult {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Thin wrapper around the Gemini SDK shared by all AI modules,
 * enforcing a hard per-call timeout and extracting token telemetry.
 */
export class GeminiClient {
  /**
   * Calls Gemini with an AbortController-based hard timeout and tracks token usage.
   * @param prompt - Fully rendered prompt (system guardrails + source text).
   * @param timeoutMs - Timeout in ms, capped by the remaining request budget.
   * @returns Raw text response and token counts.
   * @throws Error on abort, network failure or non-2xx status.
   */
  async callGeminiWithTimeout(prompt: string, timeoutMs: number = PER_CALL_TIMEOUT_MS): Promise<GeminiCallResult> {
    // 1. Initialize AbortController and set a hard timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      // 2. Instantiate the real Gemini SDK client
      const apiKey = process.env.GEMINI_API_KEY || '';
      if (!apiKey) throw new Error('GEMINI_API_KEY is missing in environment variables.');

      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: GEMINI_MODEL,
        generationConfig: GENERATION_CONFIG,
      });

      // 3. Execute generation with the abort signal
      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
      }, { signal: controller.signal });

      // 4. Return the raw text and extract token usage metadata
      return {
        text: result.response.text(),
        inputTokens: result.response.usageMetadata?.promptTokenCount || 0,
        outputTokens: result.response.usageMetadata?.candidatesTokenCount || 0,
      };
    } catch (error: any) {
      // 5. Normalize abort errors so callers can trigger fallback logic
      if (error.name === 'AbortError' || error.message?.includes('abort')) {
        throw new Error('AI Request Timeout: Gemini model did not respond within the allocated time.');
      }
      throw error;
    } finally {
      // 6. Clear the timeout to prevent memory leaks
      clearTimeout(timeoutId);
    }
  }
}
