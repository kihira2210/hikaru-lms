import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import { QuizSnapshot } from '../quiz.snapshot';

/**
 * Data Access Layer for Attempt and Result (attempt_results) entities.
 */
export class SubmissionRepository {
  private readonly db = prisma;

  /**
   * Persists a graded attempt together with its per-question results.
   * @param data - Attempt header (quiz, user, score), the immutable quiz snapshot and graded result rows.
   * @returns The created attempt record.
   */
  async createAttemptWithResults(data: {
    quizId: string;
    userId: string;
    score: number;
    snapshotData: QuizSnapshot;
    results: {
      questionId: string;
      selectedOptionId: string | null;
      isCorrect: boolean;
      questionOrder: number;
    }[];
  }) {
    return await this.db.attempt.create({
      data: {
        quizId: data.quizId,
        userId: data.userId,
        score: data.score,
        snapshotData: data.snapshotData as unknown as Prisma.InputJsonObject,
        results: {
          create: data.results.map(r => ({
            questionId: r.questionId,
            selectedOptionId: r.selectedOptionId,
            isCorrect: r.isCorrect,
            questionOrder: r.questionOrder
          }))
        }
      },
      include: {
        results: true
      }
    });
  }

  /**
   * Returns a paginated attempt history for a user, newest first.
   * @param userId - Learner ID.
   * @param page - 1-based page number.
   * @param limit - Page size.
   * @returns The attempt rows and the total count.
   */
  async findAttemptsByUser(userId: string, page: number, limit: number) {
    const where = { userId };
    const [items, total] = await this.db.$transaction([
      this.db.attempt.findMany({
        where,
        orderBy: { startedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          quizId: true,
          score: true,
          status: true,
          startedAt: true,
          finishedAt: true,
          // Needed for snapshot-based totals and passing scores of the history view
          snapshotData: true,
          quiz: { select: { title: true, passingScore: true, _count: { select: { questions: true } } } },
        },
      }),
      this.db.attempt.count({ where }),
    ]);
    return { items, total };
  }

  /**
   * Finds an attempt with its results, questions, options and AI analysis.
   * @param attemptId - Attempt ID.
   * @returns The attempt record or null when not found.
   */
  async findAttemptById(attemptId: string) {
    return await this.db.attempt.findUnique({
      where: { id: attemptId },
      include: {
        quiz: { select: { id: true, title: true, passingScore: true, courseId: true } },
        results: {
          orderBy: { questionOrder: 'asc' },
          include: { question: { include: { options: { orderBy: { orderIndex: 'asc' } } } } },
        },
      },
    });
  }

  /**
   * Caches the serialized AI diagnosis of an attempt in Attempt.aiAnalysisJson.
   * @param attemptId - Attempt ID.
   * @param analysisJson - Serialized AttemptAnalysisResult.
   */
  async saveAiAnalysis(attemptId: string, analysisJson: string): Promise<void> {
    await this.db.attempt.update({
      where: { id: attemptId },
      data: { aiAnalysisJson: analysisJson },
    });
  }
}
