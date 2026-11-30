import { useCallback, useEffect, useState } from "react";
import { contentApi } from "../../../services/contentApi";
import { mapFlashcardDtoToCards } from "../../../services/contentMappers";
import type { FlashcardCard } from "../../../types/content";
import { toErrorMessage } from "../../create/quiz/quizApiMappers";

/** Study-ready deck: title plus cards in their persisted order. */
export interface StudyDeck {
  id: string;
  title: string;
  cards: FlashcardCard[];
  creatorId: string;
  courseId: string | null;
  /** Backend edit permission of the caller (see `canEditContent`). */
  canEdit?: boolean;
}

/** Returns the identity order [0, 1, ..., length - 1]. */
const identityOrder = (length: number) => Array.from({ length }, (_, i) => i);

/**
 * Loads a flashcard deck from the Content Service and manages the study session
 * (card order, flip/reverse, learned marks, navigation and keyboard shortcuts).
 * @param contentId - Deck ID.
 * @param onExit - Called when the user presses Escape.
 * @param shortcutsEnabled - Disable while an overlay (e.g. the edit modal) needs the keyboard.
 * @returns Deck data, load status, session state and session actions.
 */
export function useFlashcardStudy(contentId: string, onExit: () => void, shortcutsEnabled = true) {
  const [deck, setDeck] = useState<StudyDeck | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cardOrder, setCardOrder] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [isReversed, setIsReversed] = useState(false);
  const [learnedCards, setLearnedCards] = useState<Set<number>>(new Set());

  /**
   * Fetches the deck and restarts the session from the first card.
   * @returns `true` when the deck was loaded.
   */
  const reload = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const dto = await contentApi.getFlashcardById(contentId);
      const cards = mapFlashcardDtoToCards(dto);
      setDeck({ id: dto.id, title: dto.title, cards, creatorId: dto.creatorId, courseId: dto.courseId, canEdit: dto.canEdit });
      setCardOrder(identityOrder(cards.length));
      setCurrentIndex(0);
      setIsFlipped(false);
      setIsShuffled(false);
      setLearnedCards(new Set());
      return true;
    } catch (err) {
      setLoadError(toErrorMessage(err, "Failed to load the flashcard set."));
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [contentId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Shuffles the card order with Fisher-Yates and restarts from the first card. */
  const shuffle = useCallback(() => {
    const next = [...cardOrder];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setCardOrder(next);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsShuffled(true);
  }, [cardOrder]);

  /** Restores the original card order. */
  const resetOrder = useCallback(() => {
    setCardOrder(identityOrder(deck?.cards.length ?? 0));
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsShuffled(false);
  }, [deck]);

  const toggleReverse = useCallback(() => {
    setIsReversed((prev) => !prev);
    setIsFlipped(false);
  }, []);

  const toggleFlip = useCallback(() => setIsFlipped((prev) => !prev), []);

  /**
   * Toggles the "learned" mark of the card currently shown. Client-side session state only:
   * the backend has no per-learner mastery API yet, so no request is sent.
   */
  const toggleLearned = useCallback(() => {
    const actualIndex = cardOrder[currentIndex];
    setLearnedCards((prev) => {
      const next = new Set(prev);
      if (next.has(actualIndex)) next.delete(actualIndex);
      else next.add(actualIndex);
      return next;
    });
  }, [cardOrder, currentIndex]);

  const total = deck?.cards.length ?? 0;

  const goNext = useCallback(() => {
    if (currentIndex >= total - 1) return;
    setIsFlipped(false);
    setTimeout(() => setCurrentIndex((prev) => prev + 1), 150);
  }, [currentIndex, total]);

  const goPrev = useCallback(() => {
    if (currentIndex <= 0) return;
    setIsFlipped(false);
    setTimeout(() => setCurrentIndex((prev) => prev - 1), 150);
  }, [currentIndex]);

  // Keyboard shortcuts: arrows navigate, space flips, Escape exits
  useEffect(() => {
    if (!shortcutsEnabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") goNext();
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === " ") {
        e.preventDefault();
        toggleFlip();
      } else if (e.key === "Escape") onExit();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [shortcutsEnabled, goNext, goPrev, toggleFlip, onExit]);

  const actualIndex = cardOrder[currentIndex];
  const currentCard = deck && actualIndex !== undefined ? deck.cards[actualIndex] : null;

  return {
    deck,
    isLoading,
    loadError,
    reload,
    currentCard,
    currentIndex,
    total,
    isFlipped,
    isShuffled,
    isReversed,
    learnedCount: learnedCards.size,
    isCurrentLearned: actualIndex !== undefined && learnedCards.has(actualIndex),
    shuffle,
    resetOrder,
    toggleReverse,
    toggleFlip,
    toggleLearned,
    goNext,
    goPrev,
  };
}
