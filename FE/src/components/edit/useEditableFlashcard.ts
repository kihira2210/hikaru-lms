import { useCallback, useEffect, useRef, useState } from "react";
import { contentApi } from "../../services/contentApi";
import { mapCardsToFlashcardPayload, mapFlashcardDtoToCards } from "../../services/contentMappers";
import type { FlashcardCard, FlashcardDto, FlashcardPayloadDto } from "../../types/content";
import { toErrorMessage } from "../create/quiz/quizApiMappers";
import { createEmptyCard } from "../create/flashcard/FlashcardCardFields";

/** Deck metadata that is not edited in this form but must survive a PUT (which replaces it). */
type PreservedMeta = Pick<FlashcardPayloadDto, "courseId" | "topicTag">;

/**
 * Serializes the editable fields for cheap unsaved-change detection.
 * Blank cards are ignored because they are dropped on save anyway.
 */
const snapshot = (title: string, description: string, cards: FlashcardCard[], isPublic: boolean) =>
  JSON.stringify({
    title: title.trim(),
    isPublic,
    description: description.trim(),
    cards: cards
      .map((c) => ({ front: c.front.trim(), back: c.back.trim() }))
      .filter((c) => c.front || c.back),
  });

/**
 * Loads a flashcard deck from the Content Service and exposes edit state plus save/delete actions.
 * @param contentId - ID of the deck to edit.
 * @returns Editable fields, status flags and the `save` / `remove` actions.
 */
export function useEditableFlashcard(contentId: string) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [cards, setCards] = useState<FlashcardCard[]>([createEmptyCard()]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const metaRef = useRef<PreservedMeta>({});
  const initialRef = useRef<string | null>(null);

  /** Applies a backend deck to the editor state and resets the change baseline. */
  const applyDto = useCallback((dto: FlashcardDto) => {
    const loadedCards = mapFlashcardDtoToCards(dto);
    const loadedDescription = dto.description ?? "";
    metaRef.current = { courseId: dto.courseId ?? undefined, topicTag: dto.topicTag ?? undefined };
    initialRef.current = snapshot(dto.title, loadedDescription, loadedCards, dto.isPublic);
    setTitle(dto.title);
    setIsPublic(dto.isPublic);
    setDescription(loadedDescription);
    setCards(loadedCards.length > 0 ? loadedCards : [createEmptyCard()]);
  }, []);

  useEffect(() => {
    let cancelled = false;

    // 1. Reset status whenever the target deck changes
    setIsLoading(true);
    setLoadError(null);
    setActionError(null);
    initialRef.current = null;

    // 2. Fetch the deck and ignore late responses after unmount / ID change
    contentApi
      .getFlashcardById(contentId)
      .then((dto) => {
        if (!cancelled) applyDto(dto);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(toErrorMessage(err, "Failed to load the flashcard set."));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [contentId, applyDto]);

  /** Reports whether the current fields differ from the last loaded/saved deck. */
  const hasUnsavedChanges = useCallback(
    () => initialRef.current !== null && snapshot(title, description, cards, isPublic) !== initialRef.current,
    [title, description, cards, isPublic]
  );

  /**
   * Replaces the deck on the backend (blank cards are dropped by the mapper).
   * @returns `true` when the update succeeded.
   */
  const save = async (): Promise<boolean> => {
    setIsSaving(true);
    setActionError(null);
    try {
      const payload = mapCardsToFlashcardPayload(
        { title, description: description.trim() || undefined, ...metaRef.current, isPublic },
        cards
      );
      applyDto(await contentApi.updateFlashcard(contentId, payload));
      return true;
    } catch (err) {
      setActionError(toErrorMessage(err, "Failed to save the flashcard set."));
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * Permanently deletes the deck.
   * @returns `true` when the deletion succeeded.
   */
  const remove = async (): Promise<boolean> => {
    setIsSaving(true);
    setActionError(null);
    try {
      await contentApi.deleteContent(contentId);
      initialRef.current = null; // Prevents a stale "unsaved changes" prompt after deletion
      return true;
    } catch (err) {
      setActionError(toErrorMessage(err, "Failed to delete the flashcard set."));
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    title,
    setTitle,
    description,
    setDescription,
    isPublic,
    setIsPublic,
    /** Course the deck belongs to (helper text of the visibility switch). */
    courseId: metaRef.current.courseId ?? null,
    cards,
    setCards,
    isLoading,
    loadError,
    isSaving,
    actionError,
    hasUnsavedChanges,
    save,
    remove,
  };
}
