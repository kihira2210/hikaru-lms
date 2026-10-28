import { Response } from 'express';
import { ContentGeneratorModule } from '../modules/ContentGeneratorModule';
import { UsageAndLogModule } from '../modules/UsageAndLogModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';

/**
 * HTTP Controller for AI endpoints (/api/v1/ai/*).
 */
export class AIGeneratorController {
  private contentGeneratorModule = new ContentGeneratorModule();
  private usageAndLogModule = new UsageAndLogModule();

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
  generateDistractors = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    throw new Error('not implemented');
  };

  /**
   * POST /api/v1/ai/analyze-attempt
   * Diagnoses knowledge gaps of an attempt and returns adaptive practice.
   */
  analyzeAttempt = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    throw new Error('not implemented');
  };

  /**
   * GET /api/v1/ai/quota
   * Returns the AI quota status of the current user.
   */
  getQuota = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    throw new Error('not implemented');
  };
}
