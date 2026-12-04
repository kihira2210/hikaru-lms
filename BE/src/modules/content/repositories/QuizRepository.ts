import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import { resolveCreateVisibility, visibilityUpdate } from '../content.access';
import { QuizPayload } from '../content.types';
import { planQuizUpdate, toOptionRows, toQuestionColumns } from './quizUpdatePlan';

/**
 * Interactive transaction timeout for quiz updates: a safety net above Prisma's 5,000 ms default
 * for the cross-region Render (Oregon) to Aiven MySQL link; the diff keeps round trips minimal.
 */
const QUIZ_UPDATE_TX_TIMEOUT_MS = 15_000;

/** Columns of stored questions and options loaded once for the update diff. */
const DIFF_SELECT = {
  id: true, content: true, difficulty: true, explanation: true, evidenceQuote: true, defaultPoints: true, orderIndex: true,
  options: { select: { id: true, content: true, isAnswer: true, orderIndex: true } },
} satisfies Prisma.QuestionSelect;

/** Include clause returning questions and options in display order. */
const QUIZ_INCLUDE = {
  questions: {
    orderBy: { orderIndex: 'asc' },
    include: { options: { orderBy: { orderIndex: 'asc' } } },
  },
} satisfies Prisma.QuizInclude;

/**
 * Maps quiz metadata to Prisma scalar columns (only fields present in the payload).
 * @param data - Quiz payload.
 */
function toQuizColumns(data: QuizPayload) {
  return {
    title: data.title,
    description: data.description ?? '',
    courseId: data.courseId ?? null,
    subject: data.subject ?? null,
    ...visibilityUpdate(data.isPublic),
    ...(data.timeLimitMinutes !== undefined && { timeLimitMinutes: data.timeLimitMinutes }),
    ...(data.passingScore !== undefined && { passingScore: data.passingScore }),
  };
}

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
        ...toQuizColumns(data),
        isPublic: resolveCreateVisibility(data.isPublic),
        creatorId,
        questions: {
          create: data.questions.map((q, index) => ({
            ...toQuestionColumns(q, index),
            options: { create: toOptionRows(q.options) },
          })),
        },
      },
      include: QUIZ_INCLUDE,
    });
  }

  /**
   * Finds a quiz with its questions and options ordered by `orderIndex`.
   * @param quizId - Quiz ID.
   * @returns The quiz record or null when not found.
   */
  async findQuizById(quizId: string) {
    return await this.db.quiz.findUnique({ where: { id: quizId }, include: QUIZ_INCLUDE });
  }

  /**
   * Finds only the ownership/visibility columns of a quiz.
   * @param quizId - Quiz ID.
   * @returns Owner and visibility, or null when not found.
   */
  async findQuizOwner(quizId: string) {
    return await this.db.quiz.findUnique({ where: { id: quizId }, select: { id: true, creatorId: true, courseId: true, isPublic: true } });
  }

  /**
   * Updates quiz metadata, questions and options inside one Prisma transaction with a minimal
   * number of round trips: the stored questions and options are read once, diffed against the
   * payload (planQuizUpdate), and only changed rows are written, deletions and creations being
   * batched with deleteMany/createMany. Questions carrying a known `id` are edited in place
   * (preserving attempt results); existing questions omitted from the payload are deleted.
   * @param quizId - Quiz ID.
   * @param data - New quiz metadata and questions.
   * @returns The updated quiz record.
   */
  async updateQuizWithQuestions(quizId: string, data: QuizPayload) {
    return await this.db.$transaction(async tx => {
      // 1. Update metadata and load the stored questions/options in one query each
      await tx.quiz.update({ where: { id: quizId }, data: toQuizColumns(data) });
      const existing = await tx.question.findMany({ where: { quizId }, select: DIFF_SELECT });
      const plan = planQuizUpdate(existing, data.questions);

      // 2. Batched deletions (options of deleted questions cascade)
      if (plan.deleteQuestionIds.length > 0) await tx.question.deleteMany({ where: { id: { in: plan.deleteQuestionIds } } });
      if (plan.deleteOptionIds.length > 0) await tx.option.deleteMany({ where: { id: { in: plan.deleteOptionIds } } });

      // 3. In-place updates only for rows whose content, order or answer flag changed
      for (const q of plan.updateQuestions) await tx.question.update({ where: { id: q.id }, data: q.data });
      for (const o of plan.updateOptions) await tx.option.update({ where: { id: o.id }, data: o.data });

      // 4. Batched creations (question IDs are pre-generated so options can be linked)
      if (plan.createQuestions.length > 0) {
        await tx.question.createMany({ data: plan.createQuestions.map(q => ({ ...q, quizId })) });
      }
      if (plan.createOptions.length > 0) await tx.option.createMany({ data: plan.createOptions });

      return await tx.quiz.findUniqueOrThrow({ where: { id: quizId }, include: QUIZ_INCLUDE });
    }, { timeout: QUIZ_UPDATE_TX_TIMEOUT_MS });
  }

  /**
   * Deletes a quiz (questions, options and attempts cascade).
   * @param quizId - Quiz ID.
   */
  async deleteQuiz(quizId: string) {
    await this.db.quiz.delete({ where: { id: quizId } });
  }
}
