import React, { useState, useRef, useCallback, useEffect } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { contentApi } from "../../services/contentApi";
import { mapCardsToFlashcardPayload } from "../../services/contentMappers";
import { toErrorMessage } from "./quiz/quizApiMappers";
import type { FlashcardCard } from "../../types/content";
import VisibilityToggle, { useCreateVisibility } from "../shared/VisibilityToggle";
import FlashcardCardFields, { createEmptyCard, type CardErrors } from "./flashcard/FlashcardCardFields";

type UnsavedCheckFunction = () => boolean;
type ResetFunction = () => void;

interface FlashcardProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<UnsavedCheckFunction | null> | null;
  onResetDataRef: React.MutableRefObject<ResetFunction | null> | null;
  /** Receives the backend ID of the newly created deck. */
  onSuccess: (contentId: string) => void;
  /** Optional course the new deck is attached to. */
  courseId?: string;
}

/**
 * Validates every card; both sides are mandatory when creating a deck.
 * @param cards - Editor cards.
 * @returns Per-card errors and the index of the first invalid card (-1 if none).
 */
const validateCards = (cards: FlashcardCard[]) => {
  const errors: CardErrors[] = cards.map((card) => ({
    front: card.front.trim() ? "" : "Front side is required.",
    back: card.back.trim() ? "" : "Back side is required.",
  }));
  const firstInvalid = errors.findIndex((e) => e.front || e.back);
  return { errors, firstInvalid };
};

/**
 * Flashcard deck creation form backed by POST /content/flashcard.
 * @param props - Navigation callbacks and the parent's unsaved-check/reset refs.
 */
export default function Flashcard({ onCheckUnsavedDataRef, onResetDataRef, onSuccess, courseId }: FlashcardProps) {
  const [isPublic, setIsPublic] = useCreateVisibility(courseId);
  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState("");
  const [description, setDescription] = useState("");
  const [cards, setCards] = useState<FlashcardCard[]>([createEmptyCard()]);
  const [errors, setErrors] = useState<CardErrors[]>([{}]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const titleRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  /** Updates one side of a card immutably and clears its error. */
  const updateCard = (index: number, field: keyof FlashcardCard, value: string) => {
    setCards((prev) => prev.map((card, i) => (i === index ? { ...card, [field]: value } : card)));
    setErrors((prev) => prev.map((err, i) => (i === index ? { ...err, [field]: "" } : err)));
  };

  const addCard = () => {
    setCards((prev) => [...prev, createEmptyCard()]);
    setErrors((prev) => [...prev, {}]);
  };

  const removeCard = (index: number) => {
    setCards((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : [createEmptyCard()]));
    setErrors((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : [{}]));
    cardRefs.current = cardRefs.current.filter((_, i) => i !== index);
  };

  /** Clears the whole form back to a single blank card. */
  const resetAllData = useCallback(() => {
    setIsPublic(false);
    setTitle("");
    setTitleError("");
    setDescription("");
    setCards([createEmptyCard()]);
    setErrors([{}]);
    setSubmitError(null);
    cardRefs.current = [];
  }, []);

  /** Reports whether the user typed anything that would be lost on navigation. */
  const checkUnsavedData = useCallback(() => {
    if (title.trim() || description.trim() || cards.length > 1) return true;
    return cards.some((card) => card.front.trim() || card.back.trim());
  }, [title, description, cards]);

  useEffect(() => {
    if (!onCheckUnsavedDataRef) return;
    onCheckUnsavedDataRef.current = checkUnsavedData;
    return () => {
      onCheckUnsavedDataRef.current = null;
    };
  }, [onCheckUnsavedDataRef, checkUnsavedData]);

  useEffect(() => {
    if (!onResetDataRef) return;
    onResetDataRef.current = resetAllData;
    return () => {
      onResetDataRef.current = null;
    };
  }, [onResetDataRef, resetAllData]);

  /** Validates the form, creates the deck on the backend and reports the new ID. */
  const handleSubmit = async () => {
    if (isSubmitting) return;

    // 1. Validate the title and every card, then scroll to the first problem
    const nextTitleError = title.trim() ? "" : "Title is required.";
    const { errors: cardErrors, firstInvalid } = validateCards(cards);
    setTitleError(nextTitleError);
    setErrors(cardErrors);
    if (nextTitleError) {
      titleRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (firstInvalid !== -1) {
      cardRefs.current[firstInvalid]?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    // 2. Map editor cards (front/back) to the API DTO (frontText/backText) and persist
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const payload = mapCardsToFlashcardPayload(
        { title, description: description.trim() || undefined, courseId: courseId || undefined, isPublic },
        cards
      );
      const created = await contentApi.createFlashcard(payload);
      alert(`"${created.title}" Flashcard set has been successfully created!`);

      // 3. Reset the form before handing the real backend ID to the parent
      resetAllData();
      onSuccess(created.id);
    } catch (err) {
      setSubmitError(toErrorMessage(err, "Failed to create the flashcard set. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        <div className="space-y-2" ref={titleRef}>
          <Label>
            Title <span style={{ color: "red" }}>*</span>
          </Label>
          <Input
            placeholder="Enter flashcard title"
            className={`h-[60px] rounded-[12px] ${titleError ? "border-red-500" : ""}`}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (e.target.value.trim()) setTitleError("");
            }}
            data-testid="flashcard-title-input"
          />
          {titleError && (
            <p style={{ color: "red" }} data-testid="flashcard-title-error">
              {titleError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            placeholder="Describe your flashcard set..."
            className="min-h-[150px] rounded-[12px]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            data-testid="flashcard-description-input"
          />
        </div>

        <VisibilityToggle checked={isPublic} onChange={setIsPublic} courseId={courseId} disabled={isSubmitting} testIdPrefix="flashcard" />

        {cards.map((card, index) => (
          <div
            key={index}
            ref={(el) => {
              cardRefs.current[index] = el;
            }}
          >
            <FlashcardCardFields
              index={index}
              card={card}
              errors={errors[index]}
              canRemove={cards.length > 1}
              onChange={updateCard}
              onRemove={removeCard}
            />
          </div>
        ))}

        <Button
          type="button"
          onClick={addCard}
          className="h-[60px] w-full rounded-[12px] bg-[#e6e6e6] text-[#333] hover:bg-[#d4d4d4] cursor-pointer"
          data-testid="flashcard-add-card-button"
        >
          + Add Flashcard
        </Button>

        {submitError && (
          <p role="alert" className="text-sm text-center" style={{ color: "red" }} data-testid="flashcard-submit-error">
            {submitError}
          </p>
        )}

        <Button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="h-[60px] w-[60%] mx-auto block rounded-[12px] bg-[#f48c06] hover:bg-[#d67b05] mt-4 cursor-pointer"
          data-testid="flashcard-submit-button"
        >
          {isSubmitting ? "Creating..." : "Create Flashcards Set"}
        </Button>
      </Card>
    </div>
  );
}
