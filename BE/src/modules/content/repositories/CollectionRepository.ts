import { prisma } from '../../../config/prisma';
import { ContentFilter } from '../content.types';

/**
 * Data Access Layer for Collection / CollectionItem entities and the content catalog.
 */
export class CollectionRepository {
  private readonly db = prisma;

  /**
   * Lists content items filtered by course, collection and type with pagination.
   * @param filter - Catalog filter and pagination options.
   * @returns The matching content rows and the total count.
   */
  async findContents(filter: ContentFilter) {
    throw new Error('CollectionRepository.findContents is not implemented.');
  }

  /**
   * Searches content items by keyword, type, course and difficulty tag.
   * @param filter - Search keyword, filters and pagination options.
   * @returns The matching content rows and the total count.
   */
  async searchContents(filter: ContentFilter) {
    throw new Error('CollectionRepository.searchContents is not implemented.');
  }

  /**
   * Links a content resource to a collection.
   * @param collectionId - Collection ID.
   * @param resourceId - ID of the Quiz / FlashcardDeck / Document / Video.
   * @param resourceType - Content type of the resource.
   * @returns The created collection item.
   */
  async addItem(collectionId: string, resourceId: string, resourceType: string) {
    throw new Error('CollectionRepository.addItem is not implemented.');
  }

  /**
   * Removes every collection link that points to a deleted resource.
   * @param resourceId - ID of the deleted resource.
   */
  async removeItemsByResource(resourceId: string) {
    throw new Error('CollectionRepository.removeItemsByResource is not implemented.');
  }
}
