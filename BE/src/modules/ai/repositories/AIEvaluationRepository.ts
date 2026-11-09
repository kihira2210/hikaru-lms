import { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import { AIEvaluationEntry } from '../ai.types';

/**
 * Data Access Layer for AIEvaluation (ai_evaluations) entities,
 * storing LLM-as-a-Judge quality assessments of generated content.
 */
export class AIEvaluationRepository {
  /**
   * @param db - Prisma client; defaults to the shared singleton, override in tests.
   */
  constructor(private readonly db: PrismaClient = prisma) {}

  /**
   * Persists one judge evaluation linked to the AILog row of the judged generation.
   * @param data - Judge configuration, scores, verdict and rationale of a single evaluation.
   * @returns The created evaluation record.
   */
  async createEvaluation(data: AIEvaluationEntry) {
    return await this.db.aIEvaluation.create({
      data: {
        generationLogId: data.generationLogId,
        judgeLogId: data.judgeLogId ?? null,
        targetType: data.targetType,
        targetId: data.targetId ?? null,
        judgeModel: data.judgeModel,
        rubricVersion: data.rubricVersion,
        status: data.status ?? 'COMPLETED',
        qualityScore: data.qualityScore ?? null,
        verdict: data.verdict ?? null,
        evaluationMetrics: toJson(data.evaluationMetrics),
        itemScores: toJson(data.itemScores),
        rationale: data.rationale ?? null,
        errorMessage: data.errorMessage ?? null,
      },
    });
  }
}

/**
 * Converts an optional object into a Prisma JSON input, mapping absent values to SQL NULL.
 * @param value - Serializable object or undefined.
 * @returns A Prisma-compatible JSON value.
 */
function toJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return value === undefined ? Prisma.DbNull : (value as Prisma.InputJsonValue);
}
