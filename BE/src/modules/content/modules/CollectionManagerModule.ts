import { CollectionRepository } from '../repositories/CollectionRepository';
import { ContentFilter, ContentType, QuestionDifficulty } from '../content.types';
import { HttpError, paginated } from '../../../utils/http.util';
import { resolveViewerScope } from '../content.access';

const CONTENT_TYPES: ContentType[] = ['QUIZ', 'FLASHCARD', 'DOCUMENT', 'VIDEO'];
const DIFFICULTIES: QuestionDifficulty[] = ['EASY', 'NORMAL', 'HARD'];

/**
 * Validates enum filters of a catalog query.
 * @param filter - Parsed catalog filter.
 * @throws HttpError(400) for unknown `type` or `difficulty` values.
 */
function assertValidFilter(filter: ContentFilter): void {
  if (filter.type && !CONTENT_TYPES.includes(filter.type)) {
    throw HttpError.badRequest(`"type" must be one of ${CONTENT_TYPES.join(', ')}.`);
  }
  if (filter.difficulty && !DIFFICULTIES.includes(filter.difficulty)) {
    throw HttpError.badRequest(`"difficulty" must be one of ${DIFFICULTIES.join(', ')}.`);
  }
}

/**
 * Business logic for collections, content catalog listing and keyword search.
 */
export class CollectionManagerModule {
  /**
   * Dependencies are injected via the constructor (defaults keep production wiring simple).
   * @param collectionRepository - Collection and content catalog data access.
   */
  constructor(
    private readonly collectionRepository: CollectionRepository = new CollectionRepository(),
  ) {}

  /**
   * Lists contents visible to the user, filtered by course, collection and type.
   * @param userId - Authenticated user ID.
   * @param filter - Catalog filter and pagination options.
   * @param role - System role from the JWT (admins see everything).
   * @returns Content rows (with `canEdit`) and pagination metadata.
   */
  async listContents(userId: string, filter: ContentFilter, role = '') {
    assertValidFilter(filter);
    const scope = await resolveViewerScope(userId, role);
    const { items, total } = await this.collectionRepository.findContents(filter, scope);
    return paginated(items, total, filter.page, filter.limit);
  }

  /**
   * Searches contents visible to the user by keyword and filters.
   * @param userId - Authenticated user ID.
   * @param filter - Search keyword, filters and pagination options.
   * @param role - System role from the JWT (admins see everything).
   * @returns Content rows (with `canEdit`) and pagination metadata.
   */
  async searchContents(userId: string, filter: ContentFilter, role = '') {
    if (!filter.q) throw HttpError.badRequest('Search keyword "q" is required.');
    assertValidFilter(filter);
    const scope = await resolveViewerScope(userId, role);
    const { items, total } = await this.collectionRepository.searchContents(filter, scope);
    return paginated(items, total, filter.page, filter.limit);
  }
}
