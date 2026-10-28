import { QuizRepository } from '../repositories/QuizRepository';
import { SubmissionRepository } from '../repositories/SubmissionRepository';
import { RolePermissionModule } from '../../organization/organization.modules';
import { AttemptAnswer, QuizPayload } from '../content.types';

/**
 * Business logic for the quiz lifecycle, automated grading and attempt history.
 */
export class QuizModule {
  private quizRepository = new QuizRepository();
  private submissionRepository = new SubmissionRepository();
  private permissionModule = new RolePermissionModule();

  /**
   * Creates a quiz after verifying the caller is a Teacher/Admin.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @param payload - Quiz metadata and nested questions.
   * @returns The created quiz.
   */
  async createQuiz(userId: string, role: string, payload: QuizPayload) {
    // 1. Basic permission check
    if (role !== 'TEACHER' && role !== 'SYS_ADMIN' && role !== 'OWNER') {
        throw new Error('Forbidden: Only instructors can create quizzes.');
    }
    
    // 2. Validate payload structure before processing
    if (!payload.title || !payload.questions || payload.questions.length === 0) {
        throw new Error('Invalid quiz payload: Missing title or questions.');
    }

    // 3. Persist the quiz and its nested questions to database
    return await this.quizRepository.createQuizWithQuestions(userId, payload);
  }

  /**
   * Returns a quiz; hides `isAnswer` for learners unless review mode is allowed.
   * @param quizId - Quiz ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @returns The quiz with questions and options.
   */
  async getQuizById(quizId: string, userId: string, role: string) {
    throw new Error('QuizModule.getQuizById is not implemented.');
  }

  /**
   * Updates a quiz after verifying the caller is the owner or an admin.
   * @param quizId - Quiz ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @param payload - New quiz metadata and questions.
   * @returns The updated quiz.
   */
  async updateQuiz(quizId: string, userId: string, role: string, payload: QuizPayload) {
    throw new Error('QuizModule.updateQuiz is not implemented.');
  }

  /**
   * Grades submitted answers, persists the attempt and builds the result breakdown.
   * @param quizId - Quiz ID.
   * @param userId - Authenticated learner ID.
   * @param answers - Submitted `{ questionId, selectedOptionId }` pairs.
   * @returns Score, question-level breakdown and related study materials.
   */
  async submitAttempt(quizId: string, userId: string, answers: AttemptAnswer[]) {
    // 1. Retrieve the quiz with its questions and correct options from DB
    const quiz = await this.quizRepository.findQuizById(quizId);
    if (!quiz) throw new Error('Quiz not found.');

    let score = 0;
    
    // 2. Iterate through the submitted answers and evaluate correctness
    const processedResults = answers.map((ans, index) => {
        // Find the matching question in the quiz payload
        const question = quiz.questions.find((q: any) => q.id === ans.questionId);
        if (!question) throw new Error(`Question ${ans.questionId} not found in quiz.`);
        
        // Identify the correct option for this question
        const correctOption = question.options.find((opt: any) => opt.isAnswer);
        
        // Strict boolean evaluation to satisfy TypeScript interface
        const isCorrect = !!(correctOption && correctOption.id === ans.selectedOptionId);
        
        if (isCorrect) score += 1;

        return {
            questionId: ans.questionId,
            selectedOptionId: ans.selectedOptionId,
            isCorrect,
            questionOrder: question.orderIndex ?? index
        };
    });

    // 3. Save the attempt record along with detailed results to DB
    return await this.submissionRepository.createAttemptWithResults({
        quizId,
        userId,
        score,
        results: processedResults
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
    throw new Error('QuizModule.getMyAttempts is not implemented.');
  }

  /**
   * Returns a detailed attempt result, restricted to its owner or an admin.
   * @param attemptId - Attempt ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @returns Selected options, correct answers, explanations and AI diagnosis.
   */
  async getAttemptDetail(attemptId: string, userId: string, role: string) {
    throw new Error('QuizModule.getAttemptDetail is not implemented.');
  }
}
