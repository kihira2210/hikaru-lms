import { Response } from 'express';
import { LearningMaterialModule } from '../modules/LearningMaterialModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';

/**
 * HTTP Controller for flashcards, documents, videos and generic material CRUD.
 */
export class LearningMaterialController {
  private materialModule = new LearningMaterialModule();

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
   * POST /api/v1/content/flashcard
   * Creates a flashcard deck and its cards.
   */
  createFlashcard = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'POST /content/flashcard');
  };

  /**
   * GET /api/v1/content/flashcard/:id
   * Retrieves a flashcard deck with all cards.
   */
  getFlashcardById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'GET /content/flashcard/:id');
  };

  /**
   * PUT /api/v1/content/flashcard/:id
   * Updates flashcard deck metadata and cards (Owner/Admin).
   */
  updateFlashcard = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'PUT /content/flashcard/:id');
  };

  /**
   * POST /api/v1/content/document
   * Creates a study document.
   */
  createDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'POST /content/document');
  };

  /**
   * POST /api/v1/content/video
   * Creates an educational video item.
   */
  createVideo = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'POST /content/video');
  };

  /**
   * GET /api/v1/content/material/:id
   * Polymorphic fetch for Document or Video details.
   */
  getMaterialById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'GET /content/material/:id');
  };

  /**
   * PUT /api/v1/content/material/:id
   * Updates Document or Video metadata and content (Owner/Admin).
   */
  updateMaterial = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'PUT /content/material/:id');
  };

  /**
   * DELETE /api/v1/content/:id
   * Deletes a content item of any type (Owner/Admin).
   */
  deleteContent = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'DELETE /content/:id');
  };
}
