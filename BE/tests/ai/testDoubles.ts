/**
 * Lightweight hand-written test doubles shared by the AI module tests (no DB, no network).
 */
import { GeminiCallResult } from '../../src/modules/ai/modules/GeminiClient';

/** Scripted response of the fake Gemini client: raw text, or an error to throw. */
export type ScriptedCall = string | Error;

/**
 * Fake GeminiClient that replays scripted responses in order and records every call.
 */
export class FakeGeminiClient {
  public calls: { prompt: string; timeoutMs: number }[] = [];

  constructor(private readonly script: ScriptedCall[]) {}

  /** Mirrors GeminiClient.callGeminiWithTimeout. */
  async callGeminiWithTimeout(prompt: string, timeoutMs: number): Promise<GeminiCallResult> {
    this.calls.push({ prompt, timeoutMs });
    const next = this.script.shift();
    if (next === undefined) throw new Error('FakeGeminiClient: no scripted response left.');
    if (next instanceof Error) throw next;
    return { text: next, inputTokens: 100, outputTokens: 50, latencyMs: 10 };
  }
}

/**
 * In-memory UsageAndLogRepository double (AILog rows and one UserQuota row per user).
 */
export class FakeUsageRepository {
  public logs: any[] = [];
  public quotas = new Map<string, any>();
  public increments: { userId: string; tokens: number }[] = [];

  async createLog(entry: any) {
    const row = { id: `log-${this.logs.length + 1}`, ...entry };
    this.logs.push(row);
    return row;
  }

  async findQuotaByUserId(userId: string) {
    return this.quotas.get(userId) ?? null;
  }

  async createDefaultQuota(userId: string) {
    const row = {
      userId, dailyRequestLimit: 50, requestsUsedToday: 0, monthlyTokenLimit: 500_000,
      tokensUsedThisMonth: 0, isBlocked: false, lastResetDate: new Date(),
    };
    this.quotas.set(userId, row);
    return row;
  }

  async incrementUsage(userId: string, tokens: number) {
    this.increments.push({ userId, tokens });
    const row = this.quotas.get(userId);
    row.requestsUsedToday += 1;
    row.tokensUsedThisMonth += tokens;
    return row;
  }

  async resetCounters(userId: string, resetMonthlyTokens: boolean) {
    const row = this.quotas.get(userId);
    row.requestsUsedToday = 0;
    if (resetMonthlyTokens) row.tokensUsedThisMonth = 0;
    row.lastResetDate = new Date();
    return row;
  }
}

/** LLM judge double that only records invocations. */
export class FakeJudge {
  public calls: unknown[][] = [];
  async evaluateGenerationFireAndForget(...args: unknown[]) {
    this.calls.push(args);
  }
}

/**
 * Builds one serialized question whose evidence_quote is the given text.
 * @param quote - Evidence quote to embed.
 * @param difficulty - Bloom level.
 * @returns A plain question object.
 */
export function question(quote: string, difficulty = 'NORMAL') {
  return {
    content: `Question about: ${quote}`,
    difficulty,
    options: [
      { content: 'Right', isAnswer: true },
      { content: 'Wrong', isAnswer: false },
    ],
    explanation: 'Because the text says so.',
    evidence_quote: quote,
  };
}
