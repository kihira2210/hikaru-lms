import { Response } from 'express';
import { QuizModule } from '../modules/QuizModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';

/**
 * HTTP Controller for quiz and attempt endpoints (/api/v1/content/quiz, /attempt*).
 */
export class AssessmentController {
  private quizModule = new QuizModule();

  /**
   * Temporary placeholder response until the endpoint is implemented.
   */
  private notImplemented(res: Response, endpoint: string): void {
    res.status(501).json({
      success: false,
      message: `${endpoint} is not implemented yet.`,
      data: null,
    });
  }

  /**
   * POST /api/v1/content/quiz
   * Creates a quiz with nested questions and options (Teacher/Admin).
   */
  createQuiz = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      // req.user is guaranteed to exist by authenticateJWT middleware
      const userId = req.user!.userId;
      const role = req.user!.role;
      const payload = req.body;
      
      const newQuiz = await this.quizModule.createQuiz(userId, role, payload);
      res.status(201).json({ success: true, data: newQuiz });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message, data: null });
    }
  };

  /**
   * GET /api/v1/content/quiz/:id
   * Fetches quiz metadata and questions (answers hidden for learners).
   */
  getQuizById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'GET /content/quiz/:id');
  };

  /**
   * PUT /api/v1/content/quiz/:id
   * Updates quiz metadata, questions and options (Owner/Admin).
   */
  updateQuiz = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'PUT /content/quiz/:id');
  };

  /**
   * POST /api/v1/content/:id/attempt
   * Submits answers, auto-grades and returns score breakdown + related materials.
   */
  submitAttempt = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const quizId = req.params.id as string;
      const userId = req.user!.userId;
      const answers = req.body; // Expecting an array of AttemptAnswer

      const result = await this.quizModule.submitAttempt(quizId, userId, answers);
      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      res.status(400).json({ success: false, message: error.message, data: null });
    }
  };

  /**
   * GET /api/v1/content/attempts/my
   * Returns the paginated attempt history of the current user.
   */
  getMyAttempts = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'GET /content/attempts/my');
  };

  /**
   * GET /api/v1/content/attempts/:id
   * Returns a detailed attempt result with explanations and AI diagnosis.
   */
  getAttemptDetail = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'GET /content/attempts/:id');
  };
}
