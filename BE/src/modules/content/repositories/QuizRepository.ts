import { Prisma } from '@prisma/client';
import { prisma } from '../../../config/prisma';
import { resolveCreateVisibility, visibilityUpdate } from '../content.access';
import { OptionPayload, QuestionPayload, QuizPayload } from '../content.types';

/**
 * Interactive transaction timeout for quiz updates. Prisma's 5,000 ms default is too short for the
 * sequential per-question queries over the cross-region Render (Oregon) to Aiven MySQL link.
 */
const QUIZ_UPDATE_TX_TIMEOUT_MS = 15_000;

/** Include clause returning questions and options in display order. */
const QUIZ_INCLUDE = {
  questions: {
    orderBy: { orderIndex: 'asc' },
    include: { options: { orderBy: { orderIndex: 'asc' } } },
  },
} satisfies Prisma.QuizInclude;

/**
 * Maps a question payload to Prisma scalar columns.
 * @param q - Question payload.
 * @param index - Display order inside the quiz.
 */
function toQuestionColumns(q: QuestionPayload, index: number) {
  return {
    content: q.content,
    difficulty: q.difficulty ?? 'NORMAL',
    explanation: q.explanation ?? null,
    evidenceQuote: q.evidenceQuote ?? null,
    defaultPoints: q.defaultPoints ?? 1,
    orderIndex: index,
  };
}

/**
 * Maps option payloads to Prisma create rows.
 * @param options - Option payloads.
 */
function toOptionRows(options: OptionPayload[]) {
  return options.map((opt, index) => ({ content: opt.content, isAnswer: !!opt.isAnswer, orderIndex: index }));
}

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
   * Updates quiz metadata, questions and options inside a Prisma transaction
   * (timeout raised to QUIZ_UPDATE_TX_TIMEOUT_MS for the remote Production database).
   * Questions carrying a known `id` are edited in place (preserving attempt results);
   * questions without an `id` are created; existing questions omitted from the payload are deleted.
   * @param quizId - Quiz ID.
   * @param data - New quiz metadata and questions.
   * @returns The updated quiz record.
   */
  async updateQuizWithQuestions(quizId: string, data: QuizPayload) {
    return await this.db.$transaction(async tx => {
      await tx.quiz.update({ where: { id: quizId }, data: toQuizColumns(data) });

      const existing = await tx.question.findMany({ where: { quizId }, select: { id: true } });
      const existingIds = new Set(existing.map(q => q.id));
      const keptIds = new Set(data.questions.map(q => q.id).filter((id): id is string => !!id && existingIds.has(id)));

      // 1. Remove questions that are no longer part of the quiz
      await tx.question.deleteMany({ where: { quizId, id: { notIn: [...keptIds] } } });

      // 2. Edit kept questions in place, create new ones
      for (const [index, q] of data.questions.entries()) {
        if (q.id && keptIds.has(q.id)) {
          await tx.question.update({ where: { id: q.id }, data: toQuestionColumns(q, index) });
          await this.syncOptions(tx, q.id, q.options);
        } else {
          await tx.question.create({
            data: { ...toQuestionColumns(q, index), quizId, options: { create: toOptionRows(q.options) } },
          });
        }
      }

      return await tx.quiz.findUniqueOrThrow({ where: { id: quizId }, include: QUIZ_INCLUDE });
    }, { timeout: QUIZ_UPDATE_TX_TIMEOUT_MS });
  }

  /**
   * Synchronizes the options of one question: edits options with a known `id`,
   * creates new ones and deletes the rest.
   * @param tx - Active transaction client.
   * @param questionId - Parent question ID.
   * @param options - Desired option list.
   */
  private async syncOptions(tx: Prisma.TransactionClient, questionId: string, options: OptionPayload[]) {
    const existing = await tx.option.findMany({ where: { questionId }, select: { id: true } });
    const existingIds = new Set(existing.map(o => o.id));
    const keptIds = options.map(o => o.id).filter((id): id is string => !!id && existingIds.has(id));

    await tx.option.deleteMany({ where: { questionId, id: { notIn: keptIds } } });
    for (const [index, opt] of options.entries()) {
      const row = { content: opt.content, isAnswer: !!opt.isAnswer, orderIndex: index };
      if (opt.id && existingIds.has(opt.id)) {
        await tx.option.update({ where: { id: opt.id }, data: row });
      } else {
        await tx.option.create({ data: { ...row, questionId } });
      }
    }
  }

  /**
   * Deletes a quiz (questions, options and attempts cascade).
   * @param quizId - Quiz ID.
   */
  async deleteQuiz(quizId: string) {
    await this.db.quiz.delete({ where: { id: quizId } });
  }
}
