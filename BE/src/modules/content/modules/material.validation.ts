import { FlashcardDeckPayload } from '../content.types';
import { requireText } from '../content.access';
import { HttpError } from '../../../utils/http.util';

/** Accepts youtube.com/watch, youtu.be and youtube.com/embed|shorts links. */
export const YOUTUBE_URL = /^https?:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{6,}/i;

/**
 * Validates a flashcard deck payload.
 * @param payload - Raw deck payload.
 * @throws HttpError(400) when the title or cards are invalid.
 */
export function assertValidDeck(payload: FlashcardDeckPayload): void {
  requireText(payload?.title, 'title');
  if (!Array.isArray(payload.cards) || payload.cards.length === 0) {
    throw HttpError.badRequest('A flashcard deck needs at least one card.');
  }
  payload.cards.forEach((card, index) => {
    if (!card?.frontText?.trim() || !card?.backText?.trim()) {
      throw HttpError.badRequest(`Card #${index + 1} must have both "frontText" and "backText".`);
    }
  });
}

