import { prisma } from '../../../config/prisma';

/**
 * Data Access Layer for Attempt and Result (attempt_results) entities.
 */
export class SubmissionRepository {
  private readonly db = prisma;

  /**
   * Persists a graded attempt together with its per-question results.
   * @param data - Attempt header (quiz, user, score) and graded result rows.
   * @returns The created attempt record.
   */
  async createAttemptWithResults(data: {
    quizId: string;
    userId: string;
    score: number;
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
    throw new Error('SubmissionRepository.findAttemptsByUser is not implemented.');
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
        results: {
          orderBy: { questionOrder: 'asc' },
          include: { question: { include: { options: { orderBy: { orderIndex: 'asc' } } } } },
        },
      },
    });
  }
}
