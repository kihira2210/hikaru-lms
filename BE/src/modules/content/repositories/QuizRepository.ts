import { prisma } from '../../../config/prisma';
import { QuizPayload } from '../content.types';

/**
 * Data Access Layer for Quiz, Question and Option entities (Fig. 19).
 */
export class QuizRepository {
  private readonly db = prisma;

  /**
   * Persists a quiz together with its nested questions and options.
   * @param creatorId - ID of the authenticated creator.
   * @param data - Quiz metadata and nested questions.
   * @returns The created quiz record.
   */
  async createQuizWithQuestions(creatorId: string, data: QuizPayload) {
    throw new Error('QuizRepository.createQuizWithQuestions is not implemented.');
  }

  /**
   * Finds a quiz with its questions and options ordered by `orderIndex`.
   * @param quizId - Quiz ID.
   * @returns The quiz record or null when not found.
   */
  async findQuizById(quizId: string) {
    throw new Error('QuizRepository.findQuizById is not implemented.');
  }

  /**
   * Replaces quiz metadata, questions and options inside a Prisma transaction.
   * @param quizId - Quiz ID.
   * @param data - New quiz metadata and questions.
   * @returns The updated quiz record.
   */
  async updateQuizWithQuestions(quizId: string, data: QuizPayload) {
    throw new Error('QuizRepository.updateQuizWithQuestions is not implemented.');
  }

  /**
   * Deletes a quiz (questions, options and attempts cascade).
   * @param quizId - Quiz ID.
   */
  async deleteQuiz(quizId: string) {
    throw new Error('QuizRepository.deleteQuiz is not implemented.');
  }
}
