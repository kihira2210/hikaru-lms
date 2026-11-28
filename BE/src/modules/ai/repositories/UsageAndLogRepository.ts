import { PrismaClient } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import { UsageLogEntry } from '../ai.types';

/**
 * Data Access Layer for UserQuota (user_quotas) and AILog (ai_logs) entities.
 */
export class UsageAndLogRepository {
  /**
   * @param db - Prisma client; defaults to the shared singleton, override in tests.
   */
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Finds the quota record of a user.
   * @param userId - Authenticated user ID.
   * @returns The quota record, or null if none exists yet.
   */
  async findQuotaByUserId(userId: string) {
    return await this.db.userQuota.findUnique({ where: { userId } });
  }

  /**
   * Creates a quota record with default limits for a user.
   * @param userId - Authenticated user ID.
   * @returns The created quota record.
   */
  async createDefaultQuota(userId: string) {
    // Upsert keeps concurrent first requests from violating the unique userId constraint
    return await this.db.userQuota.upsert({ where: { userId }, create: { userId }, update: {} });
  }

  /**
   * Atomically increments the daily request counter and monthly token counter.
   * @param userId - Authenticated user ID.
   * @param tokensUsed - Total input + output tokens consumed by the call.
   * @returns The updated quota record.
   */
  async incrementUsage(userId: string, tokensUsed: number) {
    return await this.db.userQuota.update({
      where: { userId },
      data: {
        requestsUsedToday: { increment: 1 },
        tokensUsedThisMonth: { increment: Math.max(0, Math.round(tokensUsed)) },
      },
    });
  }

  /**
   * Resets the daily request counter (and monthly tokens on a new month).
   * @param userId - Authenticated user ID.
   * @param resetMonthlyTokens - Whether the monthly token counter is also reset.
   * @returns The updated quota record.
   */
  async resetCounters(userId: string, resetMonthlyTokens: boolean) {
    return await this.db.userQuota.update({
      where: { userId },
      data: {
        requestsUsedToday: 0,
        ...(resetMonthlyTokens ? { tokensUsedThisMonth: 0 } : {}),
        lastResetDate: new Date(),
      },
    });
  }

  /**
   * Persists a telemetry row into AILog.
   * @param entry - Usage metrics and outcome of one LLM invocation.
   * @returns The created log record.
   */
  async createLog(entry: UsageLogEntry) {
    return await this.db.aILog.create({
      data: {
        userId: entry.userId,
        actionType: entry.actionType,
        inputSummary: entry.inputSummary ?? null,
        inputTokenCount: entry.inputTokenCount,
        outputTokenCount: entry.outputTokenCount,
        estimatedCost: entry.estimatedCost ?? 0,
        isSuccess: entry.isSuccess,
        errorMessage: entry.errorMessage ?? null,
        providerModel: entry.providerModel,
        clientIp: entry.clientIp ?? null,
        latencyMs: entry.latencyMs ?? null,
        generationSource: entry.generationSource ?? null,
        promptVersion: entry.promptVersion ?? null,
      },
    });
  }
}
