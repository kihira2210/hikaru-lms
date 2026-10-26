import { prisma } from '../../../config/prisma';
import { FlashcardDeckPayload } from '../content.types';

/**
 * Data Access Layer for FlashcardDeck and Flashcard entities.
 */
export class FlashcardRepository {
  private readonly db = prisma;

  /**
   * Persists a flashcard deck together with its cards.
   * @param creatorId - ID of the authenticated creator.
   * @param data - Deck metadata and card list.
   * @returns The created deck record.
   */
  async createDeckWithCards(creatorId: string, data: FlashcardDeckPayload) {
    throw new Error('FlashcardRepository.createDeckWithCards is not implemented.');
  }

  /**
   * Finds a deck with all cards ordered by `orderIndex`.
   * @param deckId - Deck ID.
   * @returns The deck record or null when not found.
   */
  async findDeckById(deckId: string) {
    throw new Error('FlashcardRepository.findDeckById is not implemented.');
  }

  /**
   * Replaces deck metadata and cards inside a Prisma transaction.
   * @param deckId - Deck ID.
   * @param data - New deck metadata and card list.
   * @returns The updated deck record.
   */
  async updateDeckWithCards(deckId: string, data: FlashcardDeckPayload) {
    throw new Error('FlashcardRepository.updateDeckWithCards is not implemented.');
  }

  /**
   * Deletes a deck (cards cascade).
   * @param deckId - Deck ID.
   */
  async deleteDeck(deckId: string) {
    throw new Error('FlashcardRepository.deleteDeck is not implemented.');
  }
}
