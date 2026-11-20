import { Response } from 'express';
import { LearningMaterialModule } from '../modules/LearningMaterialModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';
import { sendError } from '../../../utils/http.util';

/**
 * HTTP Controller for flashcards, documents, videos and generic material CRUD.
 */
export class LearningMaterialController {
  private materialModule = new LearningMaterialModule();

  /**
   * POST /api/v1/content/flashcard
   * Creates a flashcard deck and its cards. Returns 201.
   */
  createFlashcard = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const deck = await this.materialModule.createFlashcardDeck(req.user!.userId, req.user!.role, req.body);
      res.status(201).json({ success: true, data: deck });
    } catch (error) {
      sendError(res, error, 'POST /content/flashcard');
    }
  };

  /**
   * GET /api/v1/content/flashcard/:id
   * Retrieves a flashcard deck with all cards.
   */
  getFlashcardById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const deck = await this.materialModule.getFlashcardDeckById(req.params.id as string, req.user!.userId, req.user!.role);
      res.status(200).json({ success: true, data: deck });
    } catch (error) {
      sendError(res, error, 'GET /content/flashcard/:id');
    }
  };

  /**
   * PUT /api/v1/content/flashcard/:id
   * Replaces flashcard deck metadata and cards (Owner/Admin).
   */
  updateFlashcard = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const deck = await this.materialModule.updateFlashcardDeck(
        req.params.id as string,
        req.user!.userId,
        req.user!.role,
        req.body,
      );
      res.status(200).json({ success: true, data: deck });
    } catch (error) {
      sendError(res, error, 'PUT /content/flashcard/:id');
    }
  };

  /**
   * POST /api/v1/content/document
   * Creates a study document. Returns 201.
   */
  createDocument = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const document = await this.materialModule.createDocument(req.user!.userId, req.user!.role, req.body);
      res.status(201).json({ success: true, data: document });
    } catch (error) {
      sendError(res, error, 'POST /content/document');
    }
  };

  /**
   * POST /api/v1/content/video
   * Creates an educational video item. Returns 201.
   */
  createVideo = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const video = await this.materialModule.createVideo(req.user!.userId, req.user!.role, req.body);
      res.status(201).json({ success: true, data: video });
    } catch (error) {
      sendError(res, error, 'POST /content/video');
    }
  };

  /**
   * GET /api/v1/content/material/:id
   * Polymorphic fetch for Document or Video details.
   */
  getMaterialById = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const material = await this.materialModule.getMaterialById(req.params.id as string, req.user!.userId, req.user!.role);
      res.status(200).json({ success: true, data: material });
    } catch (error) {
      sendError(res, error, 'GET /content/material/:id');
    }
  };

  /**
   * PUT /api/v1/content/material/:id
   * Updates Document or Video metadata and content (Owner/Admin).
   */
  updateMaterial = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const material = await this.materialModule.updateMaterial(
        req.params.id as string,
        req.user!.userId,
        req.user!.role,
        req.body ?? {},
      );
      res.status(200).json({ success: true, data: material });
    } catch (error) {
      sendError(res, error, 'PUT /content/material/:id');
    }
  };

  /**
   * DELETE /api/v1/content/:id
   * Deletes a content item of any type (Owner/Admin).
   */
  deleteContent = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const deleted = await this.materialModule.deleteContent(req.params.id as string, req.user!.userId, req.user!.role);
      res.status(200).json({ success: true, data: deleted });
    } catch (error) {
      sendError(res, error, 'DELETE /content/:id');
    }
  };
}
