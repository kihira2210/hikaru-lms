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
    return await this.db.quiz.create({
      data: {
        title: data.title,
        description: data.description || '',
        creatorId: creatorId,
        questions: {
          create: data.questions.map((q: any, index: number) => ({
            content: q.content,
            difficulty: q.difficulty,
            orderIndex: index, // Mapped automatically for sorting
            options: {
              create: q.options.map((opt: any) => ({
                content: opt.content,
                isAnswer: opt.isAnswer
              }))
            }
          }))
        }
      },
      include: {
        questions: {
          include: { options: true }
        }
      }
    });
  }

  /**
   * Finds a quiz with its questions and options ordered by `orderIndex`.
   * @param quizId - Quiz ID.
   * @returns The quiz record or null when not found.
   */
  async findQuizById(quizId: string) {
    return await this.db.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          orderBy: { orderIndex: 'asc' },
          include: { options: true }
        }
      }
    });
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
