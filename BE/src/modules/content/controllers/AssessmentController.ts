import { Response } from 'express';
import { QuizModule } from '../modules/QuizModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';
import { parsePagination, sendError } from '../../../utils/http.util';

/**
 * HTTP Controller for quiz and attempt endpoints (/api/v1/content/quiz, /attempt*).
 */
export class AssessmentController {
  private quizModule = new QuizModule();

  /**
   * POST /api/v1/content/quiz
   * Creates a quiz with nested questions and options (Teacher/Admin). Returns 201.
   */
  createQuiz = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const newQuiz = await this.quizModule.createQuiz(req.user!.userId, req.user!.role, req.body);
      res.status(201).json({ success: true, data: newQuiz });
    } catch (error) {
      sendError(res, error, 'POST /content/quiz');
    }
  };

  /**
   * GET /api/v1/content/quiz/:id
   * Fetches quiz metadata and questions (answers hidden for non-owners).
   */
  getQuizById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const quiz = await this.quizModule.getQuizById(req.params.id as string, req.user!.userId, req.user!.role);
      res.status(200).json({ success: true, data: quiz });
    } catch (error) {
      sendError(res, error, 'GET /content/quiz/:id');
    }
  };

  /**
   * PUT /api/v1/content/quiz/:id
   * Updates quiz metadata, questions and options (Owner/Admin).
   */
  updateQuiz = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const quiz = await this.quizModule.updateQuiz(req.params.id as string, req.user!.userId, req.user!.role, req.body);
      res.status(200).json({ success: true, data: quiz });
    } catch (error) {
      sendError(res, error, 'PUT /content/quiz/:id');
    }
  };

  /**
   * POST /api/v1/content/:id/attempt
   * Submits answers `[{ questionId, selectedOptionId }]`, auto-grades and returns the result. Returns 201.
   */
  submitAttempt = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const result = await this.quizModule.submitAttempt(req.params.id as string, req.user!.userId, req.user!.role, req.body);
      res.status(201).json({ success: true, data: result });
    } catch (error) {
      sendError(res, error, 'POST /content/:id/attempt');
    }
  };

  /**
   * GET /api/v1/content/attempts/my?page=&limit=
   * Returns the paginated attempt history of the current user.
   */
  getMyAttempts = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { page, limit } = parsePagination(req.query);
      const history = await this.quizModule.getMyAttempts(req.user!.userId, page, limit);
      res.status(200).json({ success: true, data: history });
    } catch (error) {
      sendError(res, error, 'GET /content/attempts/my');
    }
  };

  /**
   * GET /api/v1/content/attempts/:id
   * Returns a detailed attempt result with explanations and AI diagnosis (Owner/Admin).
   */
  getAttemptDetail = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const detail = await this.quizModule.getAttemptDetail(req.params.id as string, req.user!.userId, req.user!.role);
      res.status(200).json({ success: true, data: detail });
    } catch (error) {
      sendError(res, error, 'GET /content/attempts/:id');
    }
  };
}
