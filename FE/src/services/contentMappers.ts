/**
 * Pure mappers between Content Service DTOs and Frontend models that are not
 * quiz-specific: content type casing and flashcard field names.
 */
import type {
  ContentKind,
  ContentTypeDto,
  FlashcardCard,
  FlashcardDto,
  FlashcardPayloadDto,
} from '../types/content';

const KIND_TO_DTO: Record<ContentKind, ContentTypeDto> = {
  quiz: 'QUIZ',
  flashcard: 'FLASHCARD',
  document: 'DOCUMENT',
  video: 'VIDEO',
};

/**
 * Converts a Frontend content kind to the backend enum.
 * @param kind - Lowercase kind (e.g. `"quiz"`).
 * @returns Uppercase backend type (e.g. `"QUIZ"`).
 */
export const toContentTypeDto = (kind: ContentKind): ContentTypeDto => KIND_TO_DTO[kind];

/**
 * Converts a backend content type to the Frontend kind.
 * @param type - Uppercase backend type (e.g. `"FLASHCARD"`).
 * @returns Lowercase kind (e.g. `"flashcard"`).
 */
export const toContentKind = (type: ContentTypeDto): ContentKind =>
  type.toLowerCase() as ContentKind;

/**
 * Maps persisted flashcards (`frontContent`/`backContent`) to editor cards.
 * @param dto - Deck returned by the Content Service.
 * @returns Cards in display order.
 */
export const mapFlashcardDtoToCards = (dto: FlashcardDto): FlashcardCard[] =>
  [...dto.cards]
    .sort((a, b) => a.orderIndex - b.orderIndex)
    .map((card) => ({ front: card.frontContent, back: card.backContent }));

/**
 * Builds the body of POST /content/flashcard or PUT /content/flashcard/:id.
 * Blank cards are dropped because the backend rejects cards missing either side.
 * @param meta - Deck metadata.
 * @param cards - Editor cards (`front`/`back`).
 * @returns Payload using the API field names `frontText`/`backText`.
 */
export const mapCardsToFlashcardPayload = (
  meta: Omit<FlashcardPayloadDto, 'cards'>,
  cards: FlashcardCard[]
): FlashcardPayloadDto => ({
  ...meta,
  title: meta.title.trim(),
  cards: cards
    .map((card) => ({ frontText: card.front.trim(), backText: card.back.trim() }))
    .filter((card) => card.frontText && card.backText),
});
