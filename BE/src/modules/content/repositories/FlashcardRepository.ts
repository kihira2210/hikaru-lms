import { prisma } from '../../../config/prisma';
import { resolveCreateVisibility, visibilityUpdate } from '../content.access';
import { FlashcardDeckPayload } from '../content.types';

/**
 * Maps API card payloads (`frontText`/`backText`) to Prisma Flashcard columns.
 * @param cards - Card payloads.
 */
function toCardRows(cards: FlashcardDeckPayload['cards']) {
  return cards.map((card, index) => ({ frontContent: card.frontText, backContent: card.backText, orderIndex: index }));
}

/** Include clause returning cards in display order. */
const DECK_INCLUDE = { cards: { orderBy: { orderIndex: 'asc' as const } } };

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
    return await this.db.flashcardDeck.create({
      data: {
        creatorId,
        title: data.title,
        description: data.description ?? null,
        courseId: data.courseId ?? null,
        isPublic: resolveCreateVisibility(data.isPublic),
        topicTag: data.topicTag ?? null,
        cards: { create: toCardRows(data.cards) },
      },
      include: DECK_INCLUDE,
    });
  }

  /**
   * Finds a deck with all cards ordered by `orderIndex`.
   * @param deckId - Deck ID.
   * @returns The deck record or null when not found.
   */
  async findDeckById(deckId: string) {
    return await this.db.flashcardDeck.findUnique({ where: { id: deckId }, include: DECK_INCLUDE });
  }

  /**
   * Lists lightweight metadata of every flashcard deck attached to a course.
   * @param courseId - Course ID.
   * @returns Deck IDs, titles and topic tags.
   */
  async findDecksByCourseId(courseId: string) {
    return await this.db.flashcardDeck.findMany({
      where: { courseId },
      select: { id: true, title: true, topicTag: true },
      orderBy: { orderIndex: 'asc' },
    });
  }

  /**
   * Returns the subset of the given IDs that exist as flashcard decks.
   * @param deckIds - Candidate deck IDs.
   * @returns IDs that exist in the database.
   */
  async findExistingDeckIds(deckIds: string[]): Promise<string[]> {
    if (deckIds.length === 0) return [];
    const rows = await this.db.flashcardDeck.findMany({ where: { id: { in: deckIds } }, select: { id: true } });
    return rows.map(row => row.id);
  }

  /**
   * Replaces deck metadata and cards inside a Prisma transaction.
   * @param deckId - Deck ID.
   * @param data - New deck metadata and card list.
   * @returns The updated deck record.
   */
  async updateDeckWithCards(deckId: string, data: FlashcardDeckPayload) {
    return await this.db.$transaction(async tx => {
      await tx.flashcard.deleteMany({ where: { deckId } });
      return await tx.flashcardDeck.update({
        where: { id: deckId },
        data: {
          title: data.title,
          description: data.description ?? null,
          courseId: data.courseId ?? null,
          ...visibilityUpdate(data.isPublic),
          topicTag: data.topicTag ?? null,
          cards: { create: toCardRows(data.cards) },
        },
        include: DECK_INCLUDE,
      });
    });
  }

  /**
   * Deletes a deck (cards cascade).
   * @param deckId - Deck ID.
   */
  async deleteDeck(deckId: string) {
    await this.db.flashcardDeck.delete({ where: { id: deckId } });
  }
}
