import React, { useState, useEffect, useCallback, useRef } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Trash2, Save, Undo2, AlertTriangle } from "lucide-react";

// --- INTERFACES ---

interface CardData {
  front: string;
  back: string;
}

interface FlashcardSet {
  id: string;
  title: string;
  description: string;
  cards: CardData[];
}

interface FlashcardEditorProps {
  contentId: string;
  onBack: () => void;
  onSuccess: () => void;
  // Ref passed from parent
  onCheckUnsavedRef?: React.MutableRefObject<(() => boolean) | null>;
}

// --- UTILITY FUNCTIONS ---
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const deepEqual = (obj1: any, obj2: any) => {
  try {
    return JSON.stringify(obj1) === JSON.stringify(obj2);
  } catch (e) {
    return false;
  }
};

// --- COMPONENT ---

export default function FlashcardEditor({
  contentId,
  onBack,
  onSuccess,
  onCheckUnsavedRef,
}: FlashcardEditorProps) {
  const defaultCard = { front: "", back: "" };

  // --- STATE ---
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [cards, setCards] = useState<CardData[]>([defaultCard]);
  const [errors, setErrors] = useState<
    { front?: string; back?: string; title?: string }[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);

  // --- REFS ---
  const titleRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Ref to store the initial data state after loading
  const initialDataRef = useRef<{
    title: string;
    description: string;
    cards: CardData[];
  } | null>(null);

  // --- EFFECTS: LOAD DATA ---
  useEffect(() => {
    const data = localStorage.getItem("flashcards_sets");
    if (data) {
      try {
        const allSets: FlashcardSet[] = JSON.parse(data);
        const targetSet = allSets.find((set) => set.id === contentId);

        if (targetSet) {
          setTitle(targetSet.title);
          setDescription(targetSet.description);
          const loadedCards =
            targetSet.cards.length > 0 ? targetSet.cards : [defaultCard];
          setCards(loadedCards);
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          setErrors([...loadedCards.map(() => ({})), { title: "" }] as any);

          initialDataRef.current = {
            title: targetSet.title,
            description: targetSet.description,
            cards: targetSet.cards.map((c) => ({
              front: c.front,
              back: c.back,
            })),
          };

          cardRefs.current = cardRefs.current.slice(0, loadedCards.length);
        } else {
          alert("Flashcard set not found.");
          onBack();
        }
      } catch (error) {
        alert("Error loading content data.");
        console.error("Loading error:", error);
        onBack();
      }
    } else {
      alert("LocalStorage data not found.");
      onBack();
    }
    setIsLoading(false);
  }, [contentId, onBack]);

  // --- LOGIC: UNSAVED CHANGES ---
  const hasUnsavedChanges = useCallback(() => {
    if (!initialDataRef.current) return false;
    const currentData = {
      title: title.trim(),
      description: description.trim(),
      cards: cards.filter((c) => c.front.trim() || c.back.trim()),
    };
    const initialData = {
      title: initialDataRef.current.title,
      description: initialDataRef.current.description,
      cards: initialDataRef.current.cards.filter(
        (c) => c.front.trim() || c.back.trim()
      ),
    };
    return !deepEqual(currentData, initialData);
  }, [title, description, cards]);

  // Effect: Register unsaved check
  useEffect(() => {
    if (onCheckUnsavedRef) {
      onCheckUnsavedRef.current = hasUnsavedChanges;
    }
    return () => {
      if (onCheckUnsavedRef) {
        onCheckUnsavedRef.current = null;
      }
    };
  }, [hasUnsavedChanges, onCheckUnsavedRef]);

  // Effect: Browser Protection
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

  // --- HANDLERS: CARD MANIPULATION ---
  const updateCard = (
    index: number,
    field: "front" | "back",
    value: string
  ) => {
    const updated = [...cards];
    updated[index][field] = value;
    setCards(updated);

    const updatedErrors = errors.map((e, i) =>
      i === index ? { ...e, [field]: undefined } : e
    );
    setErrors(updatedErrors);
  };

  const addCard = () => {
    setCards([...cards, defaultCard]);
    setErrors([...errors, {}]);
  };

  const removeCard = (index: number) => {
    if (cards.length > 1) {
      setCards(cards.filter((_, i) => i !== index));
      setErrors(errors.filter((_, i) => i !== index));
      cardRefs.current = cardRefs.current.filter((_, i) => i !== index);
    } else {
      setCards([defaultCard]);
      setErrors([{}]);
    }
  };

  // --- HANDLERS: ACTIONS ---
  const handleDelete = () => {
    const confirmDelete = window.confirm(
      "Are you sure you want to permanently delete this Flashcard Set?\nThis action cannot be undone."
    );

    if (!confirmDelete) return;

    try {
      const existingDataJSON = localStorage.getItem("flashcards_sets");
      if (existingDataJSON) {
        const allSets: FlashcardSet[] = JSON.parse(existingDataJSON);
        // Filter out current set
        const newSets = allSets.filter((set) => set.id !== contentId);

        localStorage.setItem("flashcards_sets", JSON.stringify(newSets));

        // Reset ref to avoid prompt
        initialDataRef.current = null;

        alert("Flashcard set deleted successfully.");
        onSuccess();
      }
    } catch (error) {
      console.error("Error deleting set:", error);
      alert("Failed to delete the flashcard set.");
    }
  };

  const handleSave = () => {
    if (!hasUnsavedChanges()) {
      alert("No changes to save.");
      return;
    }

    let valid = true;
    let firstErrorIndex = -1;

    // 1. Validation Title
    if (!title.trim()) {
      const newErrors = [...errors];
      if (!newErrors[0]) newErrors[0] = {};
      newErrors[0].title = "Title cannot be empty.";
      setErrors(newErrors);

      valid = false;
    }

    // 2. Validation Cards
    const newCardErrors = cards.map(() => ({ front: "", back: "" }));
    let hasCardContent = false;

    cards.forEach((card, index) => {
      const isFrontEmpty = !card.front.trim();
      const isBackEmpty = !card.back.trim();

      if (!isFrontEmpty || !isBackEmpty) {
        hasCardContent = true;
      }

      if (isFrontEmpty !== isBackEmpty) {
        valid = false;
        if (isFrontEmpty) {
          newCardErrors[index].front =
            "Front side is required if back side is filled.";
        } else {
          newCardErrors[index].back =
            "Back side is required if front side is filled.";
        }

        if (firstErrorIndex === -1) {
          firstErrorIndex = index;
        }
      }
    });

    const mergedErrors = newCardErrors.map((ce, i) => ({
      ...ce,
      title: i === 0 ? errors[0]?.title : undefined,
    }));
    setErrors(mergedErrors);

    if (!hasCardContent && valid) {
      alert(
        "At least one flashcard with both front and back content is required."
      );
      if (cardRefs.current[0]) {
        cardRefs.current[0]?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
      return;
    }

    // 3. Scroll handling
    if (!valid) {
      if (!title.trim() && titleRef.current) {
        titleRef.current.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      } else if (firstErrorIndex !== -1 && cardRefs.current[firstErrorIndex]) {
        cardRefs.current[firstErrorIndex]?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
      return;
    }

    // --- SAVE PROCESS ---
    const updatedCards = cards.filter((c) => c.front.trim() && c.back.trim());
    const existingDataJSON = localStorage.getItem("flashcards_sets");
    const allSets: FlashcardSet[] = existingDataJSON
      ? JSON.parse(existingDataJSON)
      : [];

    const setIndex = allSets.findIndex((set) => set.id === contentId);

    if (setIndex > -1) {
      const updatedSet = {
        ...allSets[setIndex],
        title: title.trim(),
        description: description.trim(),
        cards: updatedCards,
      };
      allSets[setIndex] = updatedSet;

      localStorage.setItem("flashcards_sets", JSON.stringify(allSets));

      initialDataRef.current = {
        title: updatedSet.title,
        description: updatedSet.description,
        cards: updatedSet.cards.map((c) => ({ front: c.front, back: c.back })),
      };

      alert("Changes saved successfully!");
      onSuccess();
    } else {
      alert("Error: Flashcard set not found for update.");
    }
  };

  const handleDiscard = () => {
    if (hasUnsavedChanges()) {
      const confirmDiscard = window.confirm(
        "You have unsaved changes. Are you sure you want to discard and go back?"
      );
      if (!confirmDiscard) return;
    }
    onBack();
  };

  if (isLoading) {
    return (
      <div className="p-10 text-center text-[#2f327d] font-medium">
        Loading content for ID: {contentId}...
      </div>
    );
  }

  // --- RENDER ---

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <h2 className="text-3xl font-bold mb-6 text-[#2f327d]">
        Edit Flashcard Set: {title || "Untitled"}
      </h2>

      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        {/* TITLE */}
        <div className="space-y-2" ref={titleRef}>
          <Label className="font-semibold">
            Title <span style={{ color: "red" }}>*</span>
          </Label>
          <Input
            className={`h-[60px] rounded-[12px] font-medium text-lg ${
              errors[0]?.title ? "border-2 border-red-500" : ""
            }`}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors[0]?.title) {
                const newErrors = [...errors];
                if (newErrors[0]) newErrors[0].title = undefined;
                setErrors(newErrors);
              }
            }}
          />
          {errors[0]?.title && (
            <p className="text-sm" style={{ color: "red" }}>
              {errors[0].title}
            </p>
          )}
        </div>

        {/* DESCRIPTION */}
        <div className="space-y-2">
          <Label className="font-semibold">Description</Label>
          <Textarea
            className="min-h-[100px] rounded-[12px]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional: Provide a brief summary for the set."
          />
        </div>

        <hr className="my-8" />

        {/* FLASHCARDS LIST */}
        {cards.map((card, index) => (
          <div
            key={index}
            ref={(el) => {
              cardRefs.current[index] = el;
            }}
          >
            <Card className="p-6 rounded-[20px] border border-gray-300 shadow-sm space-y-6">
              {/* HEADER */}
              <div className="flex items-center justify-between">
                <Label className="font-bold text-xl text-[#252641]">
                  Flashcard {index + 1}
                </Label>

                <button
                  type="button"
                  onClick={() => removeCard(index)}
                  className="cursor-pointer"
                  style={{ color: "red" }}
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              {/* FRONT (Question) */}
              <div className="space-y-2">
                <Label>
                  Front (Question) <span style={{ color: "red" }}>*</span>
                </Label>
                <Input
                  value={card.front}
                  onChange={(e) => updateCard(index, "front", e.target.value)}
                  placeholder="Enter the question or term"
                  className={`h-[50px] rounded-[12px] ${
                    errors[index]?.front ? "border-2 border-red-500" : ""
                  }`}
                />
                {errors[index]?.front && (
                  <p className="text-sm" style={{ color: "red" }}>
                    {errors[index].front}
                  </p>
                )}
              </div>

              {/* BACK (Answer) */}
              <div className="space-y-2">
                <Label>
                  Back (Answer) <span style={{ color: "red" }}>*</span>
                </Label>
                <Input
                  value={card.back}
                  onChange={(e) => updateCard(index, "back", e.target.value)}
                  placeholder="Enter the answer or definition"
                  className={`h-[50px] rounded-[12px] ${
                    errors[index]?.back ? "border-2 border-red-500" : ""
                  }`}
                />
                {errors[index]?.back && (
                  <p className="text-sm" style={{ color: "red" }}>
                    {errors[index].back}
                  </p>
                )}
              </div>
            </Card>
          </div>
        ))}

        {/* ADD CARD BUTTON */}
        <Button
          type="button"
          onClick={addCard}
          className="h-[60px] w-full rounded-[12px] bg-[#e6e6e6] text-[#333] hover:bg-[#d4d4d4] cursor-pointer font-medium"
        >
          + Add Flashcard
        </Button>
      </Card>

      {/* FOOTER BUTTONS */}
      <div className="flex justify-between items-center mt-8">
        <Button
          onClick={handleDelete}
          variant="destructive"
          className="h-[50px] px-6 rounded-[12px] cursor-pointer font-semibold"
        >
          <Trash2 className="w-5 h-5 mr-2" /> Delete Set
        </Button>

        <div className="flex items-center gap-3">
          {hasUnsavedChanges() && (
            <span
              className="font-medium self-center flex items-center gap-1 mr-2"
              style={{ color: "#f59e0b" }}
            >
              <AlertTriangle className="w-5 h-5" /> Unsaved Changes
            </span>
          )}

          <Button
            onClick={handleDiscard}
            variant="outline"
            className="h-[50px] px-6 rounded-[12px] border-gray-400 text-gray-600 hover:bg-gray-100 cursor-pointer"
          >
            <Undo2 className="w-5 h-5 mr-2" /> Back
          </Button>

          <Button
            onClick={handleSave}
            className="h-[50px] px-6 rounded-[12px] bg-[#49bbbd] hover:bg-[#3a9a9c] cursor-pointer"
          >
            <Save className="w-5 h-5 mr-2" /> Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
}