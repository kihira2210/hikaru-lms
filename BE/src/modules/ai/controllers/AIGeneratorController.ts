import { Response } from 'express';
import { ContentGeneratorModule } from '../modules/ContentGeneratorModule';
import { AttemptAnalysisModule } from '../modules/AttemptAnalysisModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';

/** Message thrown by AttemptAnalysisModule when the attempt is missing or owned by another user. */
const ATTEMPT_ACCESS_ERROR = 'Attempt not found or access denied';

/**
 * HTTP Controller for AI endpoints (/api/v1/ai/*).
 */
export class AIGeneratorController {
  private contentGeneratorModule = new ContentGeneratorModule();
  private attemptAnalysisModule = new AttemptAnalysisModule();

  /**
   * POST /api/v1/ai/quiz-gen
   * Generates Bloom-aligned quiz questions from source text (Teacher/Admin).
   */
  generateQuiz = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { payload } = req.body;
      // req.user! is guaranteed by the AuthenticatedRequest middleware
      const userId = req.user!.userId;

      // 1. Delegate core logic to the module
      const result = await this.contentGeneratorModule.generateQuiz(userId, payload);

      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      // 2. Catch timeout errors to return 408 gracefully (preventing 504)
      const statusCode = error.message.includes('Timeout') ? 408 : 400;
      res.status(statusCode).json({ success: false, message: error.message, data: null });
    }
  };

  /**
   * POST /api/v1/ai/distractor
   * Generates plausible distractors for a given question.
   */
  generateDistractors = async (_req: AuthenticatedRequest, _res: Response): Promise<void> => {
    throw new Error('not implemented');
  };

  /**
   * POST /api/v1/ai/analyze-attempt
   * Diagnoses knowledge gaps of an attempt and returns adaptive practice.
   * AI timeouts/failures never surface as 5xx: the module returns a 200-safe fallback.
   * Body: `{ attemptId: string }`.
   */
  analyzeAttempt = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const attemptId = req.body?.attemptId;
    if (typeof attemptId !== 'string' || attemptId.trim().length === 0) {
      res.status(400).json({ success: false, message: '"attemptId" is required.', data: null });
      return;
    }

    try {
      const result = await this.attemptAnalysisModule.analyzeAttempt(req.user!.userId, { attemptId: attemptId.trim() });
      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      const message: string = error?.message ?? 'Attempt analysis failed.';
      // 404 (not 403) so that attempt IDs of other users are not disclosed
      if (message.includes(ATTEMPT_ACCESS_ERROR)) {
        res.status(404).json({ success: false, message, data: null });
        return;
      }
      console.error('[AI Engine - Attempt Analysis] Unexpected controller error:', error);
      res.status(500).json({ success: false, message: 'Internal server error.', data: null });
    }
  };

  /**
   * GET /api/v1/ai/quota
   * Returns the AI quota status of the current user.
   */
  getQuota = async (_req: AuthenticatedRequest, _res: Response): Promise<void> => {
    throw new Error('not implemented');
  };
}
