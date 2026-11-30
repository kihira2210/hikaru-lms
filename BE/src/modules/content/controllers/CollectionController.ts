import { Response } from 'express';
import { CollectionManagerModule } from '../modules/CollectionManagerModule';
import { AuthenticatedRequest } from '../../../middlewares/auth.middleware';
import { parsePagination, queryString, sendError } from '../../../utils/http.util';
import { ContentFilter, ContentType, QuestionDifficulty } from '../content.types';

/**
 * Builds a catalog filter from query parameters (`q`, `type`, `courseId`, `collectionId`, `difficulty`, `page`, `limit`).
 * @param query - Express request query object.
 */
function toContentFilter(query: Record<string, unknown>): ContentFilter {
  const { page, limit } = parsePagination(query);
  return {
    q: queryString(query.q),
    type: queryString(query.type)?.toUpperCase() as ContentType | undefined,
    courseId: queryString(query.courseId),
    collectionId: queryString(query.collectionId),
    difficulty: queryString(query.difficulty)?.toUpperCase() as QuestionDifficulty | undefined,
    page,
    limit,
  };
}

/**
 * HTTP Controller for content catalog listing and search (/api/v1/content/list, /search).
 */
export class CollectionController {
  private collectionModule = new CollectionManagerModule();

  /**
   * GET /api/v1/content/list
   * Lists contents filtered by courseId, collectionId, type with pagination.
   */
  listContents = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const data = await this.collectionModule.listContents(req.user!.userId, toContentFilter(req.query), req.user!.role);
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /content/list');
    }
  };

  /**
   * GET /api/v1/content/search
   * Searches contents by keyword (q), type, courseId and difficulty.
   */
  searchContents = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const data = await this.collectionModule.searchContents(req.user!.userId, toContentFilter(req.query), req.user!.role);
      res.status(200).json({ success: true, data });
    } catch (error) {
      sendError(res, error, 'GET /content/search');
    }
  };
}
