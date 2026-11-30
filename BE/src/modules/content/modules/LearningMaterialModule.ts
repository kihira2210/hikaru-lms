import { Prisma } from '@prisma/client';
import { FlashcardRepository } from '../repositories/FlashcardRepository';
import { DocumentRepository } from '../repositories/DocumentRepository';
import { VideoRepository } from '../repositories/VideoRepository';
import { QuizRepository } from '../repositories/QuizRepository';
import { CollectionRepository } from '../repositories/CollectionRepository';
import { ContentType, DocumentPayload, FlashcardDeckPayload, MaterialUpdatePayload, VideoPayload } from '../content.types';
import {
  assertCanManageCourseContent,
  assertCanModifyContent,
  assertCanViewContent,
  canModifyContent,
  normalizeResourceUrl,
  requireText,
  resolveCreateVisibility,
} from '../content.access';
import { HttpError } from '../../../utils/http.util';
import { YOUTUBE_URL, assertValidDeck } from './material.validation';

/**
 * Business logic for flashcard decks, documents, videos and cross-type deletion.
 */
export class LearningMaterialModule {
  /**
   * Dependencies are injected via the constructor (defaults keep production wiring simple).
   * @param flashcardRepository - Flashcard deck data access.
   * @param documentRepository - Document data access.
   * @param videoRepository - Video data access.
   * @param quizRepository - Quiz data access (used for cross-type deletion).
   * @param collectionRepository - Collection data access (used for cross-type deletion).
   */
  constructor(
    private readonly flashcardRepository: FlashcardRepository = new FlashcardRepository(),
    private readonly documentRepository: DocumentRepository = new DocumentRepository(),
    private readonly videoRepository: VideoRepository = new VideoRepository(),
    private readonly quizRepository: QuizRepository = new QuizRepository(),
    private readonly collectionRepository: CollectionRepository = new CollectionRepository(),
  ) {}

  /**
   * Creates a flashcard deck; maps `frontText`/`backText` to Prisma columns.
   * @param userId - Authenticated creator ID.
   * @param role - System role from the JWT.
   * @param payload - Deck metadata and cards (a `courseId` requires Owner/Co-Instructor rights).
   * @returns The created deck.
   */
  async createFlashcardDeck(userId: string, role: string, payload: FlashcardDeckPayload) {
    assertValidDeck(payload);
    await assertCanManageCourseContent(userId, role, payload.courseId);
    return await this.flashcardRepository.createDeckWithCards(userId, payload);
  }

  /**
   * Returns a flashcard deck with all cards.
   * @param deckId - Deck ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @returns The deck with cards and a `canEdit` flag for the caller.
   */
  async getFlashcardDeckById(deckId: string, userId: string, role: string) {
    const deck = await this.flashcardRepository.findDeckById(deckId);
    if (!deck) throw HttpError.notFound('Flashcard deck not found.');
    await assertCanViewContent(deck, userId, role);
    return { ...deck, canEdit: await canModifyContent(deck, userId, role) };
  }

  /**
   * Updates a flashcard deck (creator, course Owner/Co-Instructor or system admin).
   * @param deckId - Deck ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @param payload - New deck metadata and cards.
   * @returns The updated deck.
   */
  async updateFlashcardDeck(deckId: string, userId: string, role: string, payload: FlashcardDeckPayload) {
    const deck = await this.flashcardRepository.findDeckById(deckId);
    if (!deck) throw HttpError.notFound('Flashcard deck not found.');
    await assertCanModifyContent(deck, userId, role);
    assertValidDeck(payload);
    await assertCanManageCourseContent(userId, role, payload.courseId);
    return await this.flashcardRepository.updateDeckWithCards(deckId, payload);
  }

  /**
   * Creates a study document and optionally links it to a collection owned by the caller.
   * @param userId - Authenticated creator ID.
   * @param role - System role from the JWT.
   * @param payload - Document metadata and content or file URL (a `courseId` requires Owner/Co-Instructor rights).
   * @returns The created document.
   */
  async createDocument(userId: string, role: string, payload: DocumentPayload) {
    const title = requireText(payload?.title, 'title');
    const fileUrl = normalizeResourceUrl(payload.fileUrl);
    if (!payload.content?.trim() && !fileUrl) {
      throw HttpError.badRequest('Either "content" or "fileUrl" is required.');
    }
    if (payload.collectionId) {
      const collection = await this.collectionRepository.findCollectionById(payload.collectionId);
      if (!collection) throw HttpError.notFound('Collection not found.');
      if (collection.ownerId !== userId) throw HttpError.forbidden('You can only add documents to your own collections.');
    }
    await assertCanManageCourseContent(userId, role, payload.courseId);

    const document = await this.documentRepository.createDocument({
      creatorId: userId,
      title,
      description: payload.description,
      fileUrl,
      fileType: fileUrl ? 'PDF' : 'TEXT',
      extractedText: payload.content,
      courseId: payload.courseId,
      isPublic: resolveCreateVisibility(payload.isPublic),
    });
    if (payload.collectionId) await this.collectionRepository.addItem(payload.collectionId, document.id, 'DOCUMENT');
    return document;
  }

  /**
   * Creates an educational video; maps `youtubeUrl`/`duration` to Prisma columns.
   * @param userId - Authenticated creator ID.
   * @param role - System role from the JWT.
   * @param payload - Video metadata (a `courseId` requires Owner/Co-Instructor rights).
   * @returns The created video.
   */
  async createVideo(userId: string, role: string, payload: VideoPayload) {
    const title = requireText(payload?.title, 'title');
    const youtubeUrl = requireText(payload.youtubeUrl, 'youtubeUrl');
    if (!YOUTUBE_URL.test(youtubeUrl)) throw HttpError.badRequest('"youtubeUrl" must be a valid YouTube link.');
    if (payload.duration !== undefined && (!Number.isInteger(payload.duration) || payload.duration < 0)) {
      throw HttpError.badRequest('"duration" must be a non-negative integer (seconds).');
    }
    await assertCanManageCourseContent(userId, role, payload.courseId);

    return await this.videoRepository.createVideo({
      creatorId: userId,
      title,
      description: payload.description,
      fileUrl: youtubeUrl,
      durationSeconds: payload.duration,
      courseId: payload.courseId,
      isPublic: resolveCreateVisibility(payload.isPublic),
    });
  }

  /**
   * Polymorphic fetch: resolves a material ID to a Document or a Video.
   * @param materialId - Document or Video ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @returns The material with a `type` discriminator and a `canEdit` flag for the caller.
   */
  async getMaterialById(materialId: string, userId: string, role: string) {
    const document = await this.documentRepository.findDocumentById(materialId);
    if (document) {
      await assertCanViewContent(document, userId, role);
      return { type: 'DOCUMENT' as const, ...document, canEdit: await canModifyContent(document, userId, role) };
    }
    const video = await this.videoRepository.findVideoById(materialId);
    if (!video) throw HttpError.notFound('Material not found.');
    await assertCanViewContent(video, userId, role);
    return { type: 'VIDEO' as const, ...video, canEdit: await canModifyContent(video, userId, role) };
  }

  /**
   * Updates a Document or Video (creator, course Owner/Co-Instructor or system admin).
   * Only whitelisted fields are applied; unknown fields are ignored.
   * @param materialId - Document or Video ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @param payload - Fields to update (a new `courseId` requires Owner/Co-Instructor rights on that course).
   * @returns The updated material.
   */
  async updateMaterial(materialId: string, userId: string, role: string, payload: MaterialUpdatePayload) {
    const material = await this.getMaterialById(materialId, userId, role);
    await assertCanModifyContent(material, userId, role);
    if (payload?.title !== undefined) requireText(payload.title, 'title');
    await assertCanManageCourseContent(userId, role, payload?.courseId);

    const common = {
      ...(payload.title !== undefined && { title: payload.title.trim() }),
      ...(payload.description !== undefined && { description: payload.description }),
      ...(payload.courseId !== undefined && { courseId: payload.courseId }),
      ...(typeof payload.isPublic === 'boolean' && { isPublic: payload.isPublic }),
    };

    if (material.type === 'DOCUMENT') {
      const data: Prisma.DocumentUncheckedUpdateInput = {
        ...common,
        ...(payload.content !== undefined && { extractedText: payload.content }),
        ...(payload.fileUrl !== undefined && { fileUrl: normalizeResourceUrl(payload.fileUrl) }),
      };
      return { type: 'DOCUMENT' as const, ...(await this.documentRepository.updateDocument(materialId, data)) };
    }

    if (payload.youtubeUrl !== undefined && !YOUTUBE_URL.test(payload.youtubeUrl)) {
      throw HttpError.badRequest('"youtubeUrl" must be a valid YouTube link.');
    }
    const data: Prisma.VideoUncheckedUpdateInput = {
      ...common,
      ...(payload.youtubeUrl !== undefined && { fileUrl: payload.youtubeUrl }),
      ...(Number.isInteger(payload.duration) && { durationSeconds: payload.duration }),
    };
    return { type: 'VIDEO' as const, ...(await this.videoRepository.updateVideo(materialId, data)) };
  }

  /**
   * Deletes any content item (quiz, deck, document, video) and its collection links.
   * @param contentId - Content ID.
   * @param userId - Authenticated user ID.
   * @param role - System role from the JWT.
   * @returns The deleted content ID and its type.
   */
  async deleteContent(contentId: string, userId: string, role: string): Promise<{ id: string; type: ContentType }> {
    const target = await this.resolveContent(contentId);
    if (!target) throw HttpError.notFound('Content not found.');
    await assertCanModifyContent(target, userId, role);

    await target.remove();
    await this.collectionRepository.removeItemsByResource(contentId);
    return { id: contentId, type: target.type };
  }

  /**
   * Locates a content item across all content tables.
   * @param contentId - Content ID.
   * @returns Its type, creator, course binding and a delete callback, or null when not found.
   */
  private async resolveContent(contentId: string) {
    const quiz = await this.quizRepository.findQuizOwner(contentId);
    if (quiz) return { type: 'QUIZ' as const, creatorId: quiz.creatorId, courseId: quiz.courseId, remove: () => this.quizRepository.deleteQuiz(contentId) };
    const deck = await this.flashcardRepository.findDeckById(contentId);
    if (deck) return { type: 'FLASHCARD' as const, creatorId: deck.creatorId, courseId: deck.courseId, remove: () => this.flashcardRepository.deleteDeck(contentId) };
    const doc = await this.documentRepository.findDocumentById(contentId);
    if (doc) return { type: 'DOCUMENT' as const, creatorId: doc.creatorId, courseId: doc.courseId, remove: () => this.documentRepository.deleteDocument(contentId) };
    const video = await this.videoRepository.findVideoById(contentId);
    if (video) return { type: 'VIDEO' as const, creatorId: video.creatorId, courseId: video.courseId, remove: () => this.videoRepository.deleteVideo(contentId) };
    return null;
  }
}
