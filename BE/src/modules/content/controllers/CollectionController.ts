import { Response } from 'express';
import { CollectionManagerModule } from '../modules/CollectionManagerModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';

/**
 * HTTP Controller for content catalog listing and search (/api/v1/content/list, /search).
 */
export class CollectionController {
  private collectionModule = new CollectionManagerModule();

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
   * GET /api/v1/content/list
   * Lists contents filtered by courseId, collectionId, type with pagination.
   */
  listContents = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'GET /content/list');
  };

  /**
   * GET /api/v1/content/search
   * Searches contents by keyword (q), type, courseId and difficulty.
   */
  searchContents = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    this.notImplemented(res, 'GET /content/search');
  };
}
