import { FlashcardRepository } from '../repositories/FlashcardRepository';
import { DocumentRepository } from '../repositories/DocumentRepository';
import { VideoRepository } from '../repositories/VideoRepository';
import { QuizRepository } from '../repositories/QuizRepository';
import { CollectionRepository } from '../repositories/CollectionRepository';
import {
  DocumentPayload,
  FlashcardDeckPayload,
  VideoPayload,
} from '../content.types';

/**
 * Business logic for flashcard decks, documents, videos and cross-type deletion.
 */
export class LearningMaterialModule {
  private flashcardRepository = new FlashcardRepository();
  private documentRepository = new DocumentRepository();
  private videoRepository = new VideoRepository();
  private quizRepository = new QuizRepository();
  private collectionRepository = new CollectionRepository();

  /**
   * Creates a flashcard deck; maps `frontText`/`backText` to Prisma columns.
   * @param userId - Authenticated creator ID.
   * @param payload - Deck metadata and cards.
   * @returns The created deck.
   */
  async createFlashcardDeck(userId: string, payload: FlashcardDeckPayload) {
    throw new Error('LearningMaterialModule.createFlashcardDeck is not implemented.');
  }

  /**
   * Returns a flashcard deck with all cards.
   * @param deckId - Deck ID.
   * @returns The deck with cards.
   */
  async getFlashcardDeckById(deckId: string) {
    throw new Error('LearningMaterialModule.getFlashcardDeckById is not implemented.');
  }

  /**
   * Updates a flashcard deck after verifying owner/admin rights.
   * @param deckId - Deck ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @param payload - New deck metadata and cards.
   * @returns The updated deck.
   */
  async updateFlashcardDeck(deckId: string, userId: string, role: string, payload: FlashcardDeckPayload) {
    throw new Error('LearningMaterialModule.updateFlashcardDeck is not implemented.');
  }

  /**
   * Creates a study document and optionally links it to a collection.
   * @param userId - Authenticated creator ID.
   * @param payload - Document metadata and content or file URL.
   * @returns The created document.
   */
  async createDocument(userId: string, payload: DocumentPayload) {
    throw new Error('LearningMaterialModule.createDocument is not implemented.');
  }

  /**
   * Creates an educational video; maps `youtubeUrl`/`duration` to Prisma columns.
   * @param userId - Authenticated creator ID.
   * @param payload - Video metadata.
   * @returns The created video.
   */
  async createVideo(userId: string, payload: VideoPayload) {
    throw new Error('LearningMaterialModule.createVideo is not implemented.');
  }

  /**
   * Polymorphic fetch: resolves a material ID to a Document or a Video.
   * @param materialId - Document or Video ID.
   * @returns The material with a `type` discriminator.
   */
  async getMaterialById(materialId: string) {
    throw new Error('LearningMaterialModule.getMaterialById is not implemented.');
  }

  /**
   * Updates a Document or Video after verifying owner/admin rights.
   * @param materialId - Document or Video ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @param payload - Fields to update.
   * @returns The updated material.
   */
  async updateMaterial(materialId: string, userId: string, role: string, payload: Record<string, unknown>) {
    throw new Error('LearningMaterialModule.updateMaterial is not implemented.');
  }

  /**
   * Deletes any content item (quiz, deck, document, video) and its collection links.
   * @param contentId - Content ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   */
  async deleteContent(contentId: string, userId: string, role: string) {
    throw new Error('LearningMaterialModule.deleteContent is not implemented.');
  }
}
