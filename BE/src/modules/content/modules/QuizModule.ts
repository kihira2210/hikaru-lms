import { QuizRepository } from '../repositories/QuizRepository';
import { SubmissionRepository } from '../repositories/SubmissionRepository';
import { AttemptAnswer, QuizPayload } from '../content.types';
import {
  assertCanManageCourseContent,
  assertCanModifyContent,
  assertCanViewContent,
  canModifyContent,
  isContentCreator,
  isOwnerOrAdmin,
} from '../content.access';
import { HttpError, paginated } from '../../../utils/http.util';
import { buildQuizSnapshot } from '../quiz.snapshot';

/**
 * Validates the structure of a quiz create/update payload.
 * @param payload - Raw quiz payload.
 * @throws HttpError(400) when the title, questions or options are invalid.
 */
function assertValidQuizPayload(payload: QuizPayload): void {
  if (!payload || typeof payload.title !== 'string' || payload.title.trim().length === 0) {
    throw HttpError.badRequest('Invalid quiz payload: "title" is required.');
  }
  if (!Array.isArray(payload.questions) || payload.questions.length === 0) {
    throw HttpError.badRequest('Invalid quiz payload: at least one question is required.');
  }
  payload.questions.forEach((q, index) => {
    if (!q?.content || !Array.isArray(q.options) || q.options.length < 2) {
      throw HttpError.badRequest(`Question #${index + 1} must have content and at least 2 options.`);
    }
    if (!q.options.some(opt => opt.isAnswer)) {
      throw HttpError.badRequest(`Question #${index + 1} must have at least one correct option.`);
    }
  });
}

/**
 * Business logic for the quiz lifecycle, automated grading and attempt history.
 */
export class QuizModule {
  /**
   * Dependencies are injected via the constructor (defaults keep production wiring simple).
   * @param quizRepository - Quiz, question and option data access.
   * @param submissionRepository - Attempt and result data access.
   */
  constructor(
    private readonly quizRepository: QuizRepository = new QuizRepository(),
    private readonly submissionRepository: SubmissionRepository = new SubmissionRepository(),
  ) {}

  /**
   * Creates a quiz after verifying the caller's role and, for course quizzes, Owner/Co-Instructor rights.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @param payload - Quiz metadata and nested questions.
   * @returns The created quiz.
   */
  async createQuiz(userId: string, role: string, payload: QuizPayload) {
    if (!isContentCreator(role)) throw HttpError.forbidden('Your role is not allowed to create quizzes.');
    assertValidQuizPayload(payload);
    await assertCanManageCourseContent(userId, role, payload.courseId);
    return await this.quizRepository.createQuizWithQuestions(userId, payload);
  }

  /**
   * Returns a quiz; answer keys, explanations and evidence quotes are hidden
   * unless the caller may modify it (creator, course Owner/Co-Instructor or system admin).
   * @param quizId - Quiz ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @returns The quiz with questions, options and a `canEdit` flag for the caller.
   */
  async getQuizById(quizId: string, userId: string, role: string) {
    const quiz = await this.quizRepository.findQuizById(quizId);
    if (!quiz) throw HttpError.notFound('Quiz not found.');
    await assertCanViewContent(quiz, userId, role);
    if (await canModifyContent(quiz, userId, role)) return { ...quiz, canEdit: true };

    return {
      ...quiz,
      canEdit: false,
      questions: quiz.questions.map(({ explanation, evidenceQuote, ...question }) => ({
        ...question,
        options: question.options.map(({ isAnswer, ...option }) => option),
      })),
    };
  }

  /**
   * Updates a quiz; allowed for a current course Owner/Co-Instructor (course quizzes), the creator (personal quizzes) or a system admin.
   * @param quizId - Quiz ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @param payload - New quiz metadata and questions.
   * @returns The updated quiz.
   */
  async updateQuiz(quizId: string, userId: string, role: string, payload: QuizPayload) {
    const owner = await this.quizRepository.findQuizOwner(quizId);
    if (!owner) throw HttpError.notFound('Quiz not found.');
    await assertCanModifyContent(owner, userId, role);
    assertValidQuizPayload(payload);
    await assertCanManageCourseContent(userId, role, payload.courseId);
    return await this.quizRepository.updateQuizWithQuestions(quizId, payload);
  }

  /**
   * Grades submitted answers, persists the attempt and builds the result breakdown.
   * @param quizId - Quiz ID.
   * @param userId - Authenticated learner ID.
   * @param answers - Submitted `{ questionId, selectedOptionId }` pairs.
   * @returns The persisted attempt with per-question results.
   */
  async submitAttempt(quizId: string, userId: string, answers: AttemptAnswer[]) {
    if (!Array.isArray(answers)) throw HttpError.badRequest('Answers must be an array of { questionId, selectedOptionId }.');

    // 1. Retrieve the quiz with its questions and correct options from DB
    const quiz = await this.quizRepository.findQuizById(quizId);
    if (!quiz) throw HttpError.notFound('Quiz not found.');

    let score = 0;

    // 2. Iterate through the submitted answers and evaluate correctness
    const processedResults = answers.map((ans, index) => {
      const question = quiz.questions.find(q => q.id === ans.questionId);
      if (!question) throw HttpError.badRequest(`Question ${ans.questionId} not found in quiz.`);

      const correctOption = question.options.find(opt => opt.isAnswer);
      const isCorrect = !!(correctOption && correctOption.id === ans.selectedOptionId);
      if (isCorrect) score += 1;

      return {
        questionId: ans.questionId,
        selectedOptionId: ans.selectedOptionId,
        isCorrect,
        questionOrder: question.orderIndex ?? index,
      };
    });

    // 3. Freeze the quiz content as seen by the learner (Immutable Snapshot pattern)
    const snapshotData = buildQuizSnapshot(quiz);

    // 4. Save the attempt record along with detailed results and the snapshot to DB
    return await this.submissionRepository.createAttemptWithResults({
      quizId,
      userId,
      score,
      snapshotData,
      results: processedResults,
    });
  }

  /**
   * Returns the paginated attempt history of the current user.
   * @param userId - Authenticated learner ID.
   * @param page - 1-based page number.
   * @param limit - Page size.
   * @returns Attempt rows and pagination metadata.
   */
  async getMyAttempts(userId: string, page: number, limit: number) {
    const { items, total } = await this.submissionRepository.findAttemptsByUser(userId, page, limit);
    const rows = items.map(({ quiz, ...attempt }) => ({
      ...attempt,
      quizTitle: quiz.title,
      totalQuestions: quiz._count.questions,
      passingScore: quiz.passingScore,
    }));
    return paginated(rows, total, page, limit);
  }

  /**
   * Returns a detailed attempt result, restricted to its owner or an admin.
   * @param attemptId - Attempt ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @returns Selected options, correct answers, explanations and AI diagnosis.
   */
  async getAttemptDetail(attemptId: string, userId: string, role: string) {
    const attempt = await this.submissionRepository.findAttemptById(attemptId);
    // 404 for foreign attempts as well, so attempt IDs of other users are not disclosed
    if (!attempt || !isOwnerOrAdmin(attempt.userId, userId, role)) throw HttpError.notFound('Attempt not found.');

    const { aiAnalysisJson, ...rest } = attempt;
    let aiAnalysis: unknown = null;
    if (aiAnalysisJson) {
      try {
        aiAnalysis = JSON.parse(aiAnalysisJson);
      } catch {
        console.warn(`[Content] Attempt ${attemptId} has malformed aiAnalysisJson; ignoring it.`);
      }
    }
    return { ...rest, totalQuestions: attempt.results.length, aiAnalysis };
  }
}
