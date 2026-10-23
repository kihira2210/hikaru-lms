import React, { useState, useRef, useCallback, useEffect } from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Trash2 } from "lucide-react";
import { v4 as uuidv4 } from "uuid";

type UnsavedCheckFunction = () => boolean;
type ResetFunction = () => void;

interface FlashcardProps {
  onBack: () => void;
  onCheckUnsavedDataRef: React.MutableRefObject<UnsavedCheckFunction | null> | null;
  onResetDataRef: React.MutableRefObject<ResetFunction | null> | null;
  onSuccess: (contentId: string) => void;
}

export default function Flashcard({
  onBack,
  onCheckUnsavedDataRef,
  onResetDataRef,
  onSuccess,
}: FlashcardProps) {
  // --- STATE & REFS ---

  const [title, setTitle] = useState("");
  const [titleError, setTitleError] = useState("");
  const titleRef = useRef<HTMLDivElement | null>(null);

  // Refs to store flashcard elements for scrolling
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [description, setDescription] = useState("");

  const defaultCard = { front: "", back: "" };
  const [cards, setCards] = useState([defaultCard]);
  const [errors, setErrors] = useState<{ front?: string; back?: string }[]>([
    { front: "", back: "" },
  ]);

  // --- UTILITY FUNCTIONS ---

  const updateCard = (
    index: number,
    field: "front" | "back",
    value: string
  ) => {
    const updated = [...cards];
    updated[index][field] = value;
    setCards(updated);

    const updatedErrors = [...errors];
    updatedErrors[index][field] = "";
    setErrors(updatedErrors);
  };

  const addCard = () => {
    setCards([...cards, defaultCard]);
    setErrors([...errors, { front: "", back: "" }]);
  };

  const removeCard = (index: number) => {
    if (cards.length > 1) {
      const newCards = cards.filter((_, i) => i !== index);
      const newErrors = errors.filter((_, i) => i !== index);
      setCards(newCards);
      setErrors(newErrors);

      // Reset refs array to avoid stale references
      cardRefs.current = cardRefs.current.filter((_, i) => i !== index);
    } else {
      setCards([defaultCard]);
      setErrors([{ front: "", back: "" }]);
    }
  };

  const resetAllData = useCallback(() => {
    setTitle("");
    setTitleError("");
    setDescription("");
    setCards([defaultCard]);
    setErrors([{ front: "", back: "" }]);
    cardRefs.current = []; // Reset refs
  }, []);

  const checkUnsavedData = useCallback(() => {
    if (!!title.trim() || !!description.trim()) return true;
    if (cards.length > 1) return true;
    if (cards.length === 1) {
      const card = cards[0];
      if (!!card.front.trim() || !!card.back.trim()) return true;
    }
    return false;
  }, [title, description, cards]);

  // --- USE EFFECTS ---
  useEffect(() => {
    if (onCheckUnsavedDataRef) {
      onCheckUnsavedDataRef.current = checkUnsavedData;
      return () => {
        onCheckUnsavedDataRef.current = null;
      };
    }
  }, [onCheckUnsavedDataRef, checkUnsavedData]);

  useEffect(() => {
    if (onResetDataRef) {
      onResetDataRef.current = resetAllData;
      return () => {
        onResetDataRef.current = null;
      };
    }
  }, [onResetDataRef, resetAllData]);

  // --- SUBMISSION LOGIC ---
  const handleSubmit = () => {
    let valid = true;
    let firstErrorIndex = -1; // Track the first error index for scrolling

    // Check Title
    if (!title.trim()) {
      setTitleError("Title is required.");
      valid = false;
    } else {
      setTitleError("");
    }

    const newErrors = cards.map(() => ({ front: "", back: "" }));

    cards.forEach((card, index) => {
      const isFrontEmpty = !card.front.trim();
      const isBackEmpty = !card.back.trim();

      if (isFrontEmpty) {
        newErrors[index].front = "Front side is required.";
        valid = false;
      }
      if (isBackEmpty) {
        newErrors[index].back = "Back side is required.";
        valid = false;
      }

      // If error found and no first error recorded yet
      if ((isFrontEmpty || isBackEmpty) && firstErrorIndex === -1) {
        firstErrorIndex = index;
      }
    });

    setErrors(newErrors);

    // Handle Scrolling
    if (!valid) {
      // Priority: Scroll to Title if invalid
      if (!title.trim() && titleRef.current) {
        titleRef.current.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
      // Else: Scroll to the first invalid card
      else if (firstErrorIndex !== -1 && cardRefs.current[firstErrorIndex]) {
        cardRefs.current[firstErrorIndex]?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
      return;
    }

    try {
      const existingDataJSON = localStorage.getItem("flashcards_sets");
      const existingSets = existingDataJSON ? JSON.parse(existingDataJSON) : [];

      const newFlashcardSet = {
        id: uuidv4(),
        title: title.trim(),
        description: description.trim(),
        cards: cards
          .map((card) => ({
            front: card.front.trim(),
            back: card.back.trim(),
          }))
          .filter((card) => card.front || card.back),
      };

      const updatedSets = [newFlashcardSet, ...existingSets];
      localStorage.setItem("flashcards_sets", JSON.stringify(updatedSets));

      alert(
        `"${newFlashcardSet.title}" Flashcard set has been successfully created!`
      );
      onSuccess(newFlashcardSet.id);
    } catch (e) {
      console.error("Error saving to LocalStorage:", e);
      alert("Error: Unable to save flashcard data locally.");
    }

    resetAllData();
  };

  return (
    <div className="p-10 max-w-4xl mx-auto">
      <Card className="p-8 rounded-[20px] shadow-md space-y-6">
        {/* TITLE */}
        <div className="space-y-2" ref={titleRef}>
          <Label>
            Title <span style={{ color: "red" }}>*</span>
          </Label>

          <Input
            placeholder="Enter flashcard title"
            className={`h-[60px] rounded-[12px] ${
              titleError ? "border-red-500" : ""
            }`}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (e.target.value.trim()) setTitleError("");
            }}
          />

          {titleError && <p style={{ color: "red" }}>{titleError}</p>}
        </div>

        {/* DESCRIPTION */}
        <div className="space-y-2">
          <Label>Description</Label>
          <Textarea
            placeholder="Describe your flashcard set..."
            className="min-h-[150px] rounded-[12px]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* FLASHCARDS LIST */}
        {cards.map((card, index) => (
          <div
            key={index}
            // Assign ref to the wrapper div
            ref={(el) => {
              cardRefs.current[index] = el;
            }}
          >
            <Card className="p-6 rounded-[20px] border border-gray-300 shadow-sm space-y-6">
              {/* HEADER */}
              <div className="flex items-center justify-between">
                <Label className="font-medium text-[#333]">
                  Flashcard {index + 1}
                </Label>

                {cards.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCard(index)}
                    className="cursor-pointer text-red-500"
                  >
                    <Trash2 style={{ color: "red" }} className="w-5 h-5" />
                  </button>
                )}
              </div>

              {/* FRONT (Question) */}
              <div className="space-y-2">
                <Label>
                  Front (Question) <span style={{ color: "red" }}>*</span>
                </Label>
                <Input
                  value={card.front}
                  onChange={(e) => updateCard(index, "front", e.target.value)}
                  placeholder="Question or keyword"
                  className={`h-[60px] rounded-[12px] ${
                    errors[index]?.front ? "border-red-500" : ""
                  }`}
                />
                {errors[index]?.front && (
                  <p style={{ color: "red" }} className="text-sm">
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
                  placeholder="Answer or explanation"
                  className={`h-[60px] rounded-[12px] ${
                    errors[index]?.back ? "border-red-500" : ""
                  }`}
                />
                {errors[index]?.back && (
                  <p style={{ color: "red" }} className="text-sm">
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
          className="h-[60px] w-full rounded-[12px] bg-[#e6e6e6] text-[#333] hover:bg-[#d4d4d4] cursor-pointer"
        >
          + Add Flashcard
        </Button>

        {/* SUBMIT BUTTON */}
        <Button
          onClick={handleSubmit}
          className="h-[60px] w-[60%] mx-auto block rounded-[12px] bg-[#f48c06] hover:bg-[#d67b05] mt-4 cursor-pointer"
        >
          Create Flashcards Set
        </Button>
      </Card>
    </div>
  );
}