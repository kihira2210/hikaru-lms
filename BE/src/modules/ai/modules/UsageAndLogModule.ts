import { UsageAndLogRepository } from '../repositories/UsageAndLogRepository';
import { QuotaStatus, QuotaSummary, UsageLogEntry } from '../ai.types';
import { HttpError } from '../../../utils/http.util';

/**
 * Business logic for AI rate limiting (UserQuota) and telemetry logging (AILog).
 * Daily counters roll over on a new UTC day, monthly token counters on a new UTC month.
 */
export class UsageAndLogModule {
  /**
   * @param usageAndLogRepository - UserQuota and AILog persistence (injectable for testing).
   */
  constructor(private readonly usageAndLogRepository: UsageAndLogRepository = new UsageAndLogRepository()) {}

  /**
   * Returns the current quota snapshot of a user, creating a default one if missing.
   * @param userId - Authenticated user ID.
   * @returns Quota limits and current consumption.
   */
  async getQuotaStatus(userId: string): Promise<QuotaStatus> {
    // 1. Load the quota record (create a default record on first use)
    let quota = (await this.usageAndLogRepository.findQuotaByUserId(userId))
      ?? (await this.usageAndLogRepository.createDefaultQuota(userId));

    // 2. Reset counters if the last reset happened on a previous UTC day/month
    const now = new Date();
    const last = quota.lastResetDate;
    const newMonth = last.getUTCFullYear() !== now.getUTCFullYear() || last.getUTCMonth() !== now.getUTCMonth();
    const newDay = newMonth || last.getUTCDate() !== now.getUTCDate();
    if (newDay) quota = await this.usageAndLogRepository.resetCounters(userId, newMonth);

    // 3. Map the record to the QuotaStatus DTO
    return {
      dailyRequestLimit: quota.dailyRequestLimit,
      requestsUsedToday: quota.requestsUsedToday,
      monthlyTokenLimit: quota.monthlyTokenLimit,
      tokensUsedThisMonth: quota.tokensUsedThisMonth,
      isBlocked: quota.isBlocked,
      lastResetDate: quota.lastResetDate,
    };
  }

  /**
   * Builds the public quota summary of a user (lazy default creation and period rollover included).
   * @param userId - Authenticated user ID.
   * @returns Limits, consumption and remaining allowance (never negative).
   */
  async getQuota(userId: string): Promise<QuotaSummary> {
    const status = await this.getQuotaStatus(userId);
    return {
      dailyRequestLimit: status.dailyRequestLimit,
      requestsUsedToday: status.requestsUsedToday,
      remainingRequestsToday: Math.max(0, status.dailyRequestLimit - status.requestsUsedToday),
      monthlyTokenLimit: status.monthlyTokenLimit,
      tokensUsedThisMonth: status.tokensUsedThisMonth,
      remainingTokensThisMonth: Math.max(0, status.monthlyTokenLimit - status.tokensUsedThisMonth),
      isBlocked: status.isBlocked,
    };
  }

  /**
   * Guards an LLM call by verifying the user is not blocked and still has quota.
   * Must be invoked BEFORE any request is sent to Gemini.
   * @param userId - Authenticated user ID.
   * @throws HttpError 403 when the user is blocked, 429 when the daily/monthly limit is reached.
   */
  async assertQuotaAvailable(userId: string): Promise<void> {
    const status = await this.getQuotaStatus(userId);
    if (status.isBlocked) throw HttpError.forbidden('AI features are blocked for this account.');
    if (status.requestsUsedToday >= status.dailyRequestLimit) {
      throw new HttpError(429, 'Daily AI request limit reached. Please try again tomorrow.');
    }
    if (status.tokensUsedThisMonth >= status.monthlyTokenLimit) {
      throw new HttpError(429, 'Monthly AI token limit reached.');
    }
  }

  /**
   * Records telemetry for one LLM invocation and updates quota counters.
   * Best-effort: failures are logged and never propagated to the caller.
   * @param entry - Usage metrics (tokens, status, model, latency summary).
   */
  async recordUsage(entry: UsageLogEntry): Promise<void> {
    // 1. Persist the telemetry row into AILog
    try {
      await this.usageAndLogRepository.createLog(entry);
    } catch (error: any) {
      console.warn('[AI Usage] Failed to write AILog:', error?.message ?? error);
    }

    // 2. Increment quota counters only when the call succeeded
    if (entry.isSuccess) await this.consumeQuota(entry.userId, entry.inputTokenCount + entry.outputTokenCount);
  }

  /**
   * Charges one AI request and the consumed tokens to the user's quota.
   * Best-effort: failures are logged and never propagated to the caller.
   * @param userId - Authenticated user ID.
   * @param tokensUsed - Total input + output tokens of the successful operation.
   */
  async consumeQuota(userId: string, tokensUsed: number): Promise<void> {
    try {
      await this.usageAndLogRepository.incrementUsage(userId, tokensUsed);
    } catch (error: any) {
      console.warn('[AI Usage] Failed to update UserQuota:', error?.message ?? error);
    }
  }
}
