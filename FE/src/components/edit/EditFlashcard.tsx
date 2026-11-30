import React, { useState, useEffect, useRef } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Trash2, Save, Undo2, AlertTriangle } from "lucide-react";
import type { FlashcardCard } from "../../types/content";
import FlashcardCardFields, { createEmptyCard, type CardErrors } from "../create/flashcard/FlashcardCardFields";
import VisibilityToggle from "../shared/VisibilityToggle";
import { useEditableFlashcard } from "./useEditableFlashcard";

interface FlashcardEditorProps {
  contentId: string;
  onBack: () => void;
  /** Called after a successful save (and after a delete when `onDeleted` is omitted). */
  onSuccess: () => void;
  /** Called after the deck was deleted; defaults to `onSuccess`. */
  onDeleted?: () => void;
  /** Ref the parent fills with this editor's unsaved-changes check. */
  onCheckUnsavedRef?: React.MutableRefObject<(() => boolean) | null>;
}

/**
 * Validates cards for an update: a card must be fully filled or fully blank.
 * @param cards - Editor cards.
 * @returns Per-card errors, the first invalid index (-1 if none) and whether any complete card exists.
 */
const validateCards = (cards: FlashcardCard[]) => {
  const errors: CardErrors[] = cards.map(({ front, back }) => ({
    front: !front.trim() && back.trim() ? "Front side is required if back side is filled." : "",
    back: front.trim() && !back.trim() ? "Back side is required if front side is filled." : "",
  }));
  return {
    errors,
    firstInvalid: errors.findIndex((e) => e.front || e.back),
    hasCompleteCard: cards.some((c) => c.front.trim() && c.back.trim()),
  };
};

/**
 * Flashcard deck editor backed by GET/PUT /content/flashcard/:id and DELETE /content/:id.
 * @param props - Deck ID, navigation callbacks and the parent's unsaved-check ref.
 */
export default function FlashcardEditor({ contentId, onBack, onSuccess, onDeleted, onCheckUnsavedRef }: FlashcardEditorProps) {
  const deck = useEditableFlashcard(contentId);
  const { title, description, cards, setCards, hasUnsavedChanges } = deck;
  const [titleError, setTitleError] = useState("");
  const [errors, setErrors] = useState<CardErrors[]>([]);

  const titleRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Register the unsaved-changes check with the parent
  useEffect(() => {
    if (onCheckUnsavedRef) onCheckUnsavedRef.current = hasUnsavedChanges;
    return () => {
      if (onCheckUnsavedRef) onCheckUnsavedRef.current = null;
    };
  }, [hasUnsavedChanges, onCheckUnsavedRef]);

  // Warn before closing the browser tab with pending changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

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
    setErrors((prev) => prev.filter((_, i) => i !== index));
    cardRefs.current = cardRefs.current.filter((_, i) => i !== index);
  };

  /** Confirms and deletes the deck on the backend. */
  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to permanently delete this Flashcard Set?\nThis action cannot be undone.")) return;
    if (await deck.remove()) {
      alert("Flashcard set deleted successfully.");
      (onDeleted ?? onSuccess)();
    }
  };

  /** Validates the form and replaces the deck on the backend. */
  const handleSave = async () => {
    if (!hasUnsavedChanges()) {
      alert("No changes to save.");
      return;
    }

    // 1. Validate title and cards
    const nextTitleError = title.trim() ? "" : "Title cannot be empty.";
    const { errors: cardErrors, firstInvalid, hasCompleteCard } = validateCards(cards);
    setTitleError(nextTitleError);
    setErrors(cardErrors);

    // 2. Scroll to the first problem, if any
    if (nextTitleError) {
      titleRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (firstInvalid !== -1) {
      cardRefs.current[firstInvalid]?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!hasCompleteCard) {
      alert("At least one flashcard with both front and back content is required.");
      cardRefs.current[0]?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    // 3. Persist; the hook surfaces API errors through `actionError`
    if (await deck.save()) {
      alert("Changes saved successfully!");
      onSuccess();
    }
  };

  const handleDiscard = () => {
    if (hasUnsavedChanges() && !window.confirm("You have unsaved changes. Are you sure you want to discard and go back?")) return;
    onBack();
  };

  if (deck.isLoading) {
    return (
      <div className="p-10 text-center text-[#2f327d] font-medium" data-testid="flashcard-edit-loading">
        Loading flashcard set...
      </div>
    );
  }

  if (deck.loadError) {
    return (
      <div className="p-10 text-center space-y-4">
        <p role="alert" style={{ color: "red" }} data-testid="flashcard-edit-load-error">{deck.loadError}</p>
        <Button variant="outline" onClick={onBack} className="cursor-pointer" data-testid="flashcard-edit-back-button">
          <Undo2 className="w-5 h-5 mr-2" /> Back
        </Button>
      </div>
    );
  }

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold mb-6 text-[#2f327d]">Edit Flashcard Set: {title || "Untitled"}</h2>

      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        <div className="space-y-2" ref={titleRef}>
          <Label className="font-semibold">
            Title <span style={{ color: "red" }}>*</span>
          </Label>
          <Input
            className={`h-[60px] rounded-[12px] font-medium text-lg ${titleError ? "border-2 border-red-500" : ""}`}
            value={title}
            onChange={(e) => {
              deck.setTitle(e.target.value);
              if (e.target.value.trim()) setTitleError("");
            }}
            data-testid="flashcard-title-input"
          />
          {titleError && <p className="text-sm" style={{ color: "red" }} data-testid="flashcard-title-error">{titleError}</p>}
        </div>

        <div className="space-y-2">
          <Label className="font-semibold">Description</Label>
          <Textarea
            className="min-h-[100px] rounded-[12px]"
            value={description}
            onChange={(e) => deck.setDescription(e.target.value)}
            placeholder="Optional: Provide a brief summary for the set."
            data-testid="flashcard-description-input"
          />
        </div>

        <VisibilityToggle checked={deck.isPublic} onChange={deck.setIsPublic} courseId={deck.courseId} disabled={deck.isSaving} testIdPrefix="flashcard" />

        <hr className="my-8" />

        {cards.map((card, index) => (
          <div key={index} ref={(el) => { cardRefs.current[index] = el; }}>
            <FlashcardCardFields index={index} card={card} errors={errors[index]} canRemove onChange={updateCard} onRemove={removeCard} />
          </div>
        ))}

        <Button
          type="button"
          onClick={addCard}
          className="h-[60px] w-full rounded-[12px] bg-[#e6e6e6] text-[#333] hover:bg-[#d4d4d4] cursor-pointer font-medium"
          data-testid="flashcard-add-card-button"
        >
          + Add Flashcard
        </Button>
      </Card>

      {deck.actionError && (
        <p role="alert" className="mt-6 text-sm text-center" style={{ color: "red" }} data-testid="flashcard-edit-error">
          {deck.actionError}
        </p>
      )}

      <div className="flex justify-between items-center mt-8">
        <Button onClick={handleDelete} disabled={deck.isSaving} variant="destructive" className="h-[50px] px-6 rounded-[12px] cursor-pointer font-semibold" data-testid="flashcard-delete-button">
          <Trash2 className="w-5 h-5 mr-2" /> Delete Set
        </Button>

        <div className="flex items-center gap-3">
          {hasUnsavedChanges() && (
            <span className="font-medium self-center flex items-center gap-1 mr-2" style={{ color: "#f59e0b" }}>
              <AlertTriangle className="w-5 h-5" /> Unsaved Changes
            </span>
          )}
          <Button onClick={handleDiscard} variant="outline" className="h-[50px] px-6 rounded-[12px] border-gray-400 text-gray-600 hover:bg-gray-100 cursor-pointer" data-testid="flashcard-discard-button">
            <Undo2 className="w-5 h-5 mr-2" /> Back
          </Button>
          <Button onClick={handleSave} disabled={deck.isSaving} className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer" data-testid="flashcard-save-button">
            <Save className="w-5 h-5 mr-2" /> {deck.isSaving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}
