import { Response } from 'express';
import { ContentGeneratorModule } from '../modules/ContentGeneratorModule';
import { AttemptAnalysisModule } from '../modules/AttemptAnalysisModule';
import { UsageAndLogModule } from '../modules/UsageAndLogModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';
import { HttpError } from '../../../utils/http.util';
import { validateQuizGenPayload } from '../utils/quizGenPayload.util';

/** Message thrown by AttemptAnalysisModule when the attempt is missing or owned by another user. */
const ATTEMPT_ACCESS_ERROR = 'Attempt not found or access denied';

/**
 * HTTP Controller for AI endpoints (/api/v1/ai/*).
 */
export class AIGeneratorController {
  private contentGeneratorModule = new ContentGeneratorModule();
  private attemptAnalysisModule = new AttemptAnalysisModule();
  private usageAndLogModule = new UsageAndLogModule();

  /**
   * POST /api/v1/ai/quiz-gen
   * Generates Bloom-aligned quiz questions from source text (Teacher/Admin).
   */
  generateQuiz = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      // 1. Reject malformed input (400) before any quota check or Gemini call
      const payload = validateQuizGenPayload(req.body?.payload);
      // req.user! is guaranteed by the AuthenticatedRequest middleware
      const userId = req.user!.userId;

      // 2. Delegate core logic to the module
      const result = await this.contentGeneratorModule.generateQuiz(userId, payload);

      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      // 3. 400 invalid input / 403 blocked / 429 quota from HttpError; timeouts map to 408 (preventing 504); other errors to 400
      const message: string = error?.message ?? 'Quiz generation failed.';
      const statusCode = error instanceof HttpError ? error.statusCode : message.includes('Timeout') ? 408 : 400;
      res.status(statusCode).json({ success: false, message, data: null });
    }
  };

  /**
   * POST /api/v1/ai/distractor
   * Generates plausible distractors for a given question.
   */
  generateDistractors = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      // Accept both `{ payload: {...} }` (as quiz-gen) and a flat body
      const payload = req.body?.payload ?? req.body ?? {};
      const result = await this.contentGeneratorModule.generateDistractors(req.user!.userId, payload);
      res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      const message: string = error?.message ?? 'Distractor generation failed.';
      // 400 validation, 403 blocked, 429 quota; 408 on LLM timeout; 502 on other upstream AI failures
      const statusCode = error instanceof HttpError ? error.statusCode : message.includes('Timeout') ? 408 : 502;
      res.status(statusCode).json({ success: false, message, data: null });
    }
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
   * Returns the AI quota summary of the current user (created with defaults on first access).
   */
  getQuota = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const data = await this.usageAndLogModule.getQuota(req.user!.userId);
      res.status(200).json({ success: true, message: 'AI quota retrieved successfully.', data });
    } catch (error: any) {
      console.error('[AI Usage] Failed to load quota:', error?.message ?? error);
      res.status(500).json({ success: false, message: 'Failed to retrieve AI quota.', data: null });
    }
  };
}
