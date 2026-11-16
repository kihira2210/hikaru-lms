import { Card } from "../../ui/card";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { Trash2 } from "lucide-react";
import type { FlashcardCard } from "../../../types/content";

/** Validation messages for one card (empty string or undefined means valid). */
export interface CardErrors {
  front?: string;
  back?: string;
}

/** A blank card used when adding a new card or resetting the editor. */
export const createEmptyCard = (): FlashcardCard => ({ front: "", back: "" });

interface FlashcardCardFieldsProps {
  index: number;
  card: FlashcardCard;
  errors?: CardErrors;
  /** Whether the remove (trash) button is shown. */
  canRemove: boolean;
  onChange: (index: number, field: keyof FlashcardCard, value: string) => void;
  onRemove: (index: number) => void;
}

/**
 * Front/back input pair for a single flashcard, shared by the create and edit flows.
 * @param props - Card values, validation errors and change/remove callbacks.
 */
export default function FlashcardCardFields({ index, card, errors, canRemove, onChange, onRemove }: FlashcardCardFieldsProps) {
  const sides: { field: keyof FlashcardCard; label: string; placeholder: string }[] = [
    { field: "front", label: "Front (Question)", placeholder: "Question or keyword" },
    { field: "back", label: "Back (Answer)", placeholder: "Answer or explanation" },
  ];

  return (
    <Card className="p-6 rounded-[20px] border border-gray-300 shadow-sm space-y-6" data-testid={`flashcard-card-${index}`}>
      <div className="flex items-center justify-between">
        <Label className="font-medium text-[#333]">Flashcard {index + 1}</Label>
        {canRemove && (
          <button
            type="button"
            onClick={() => onRemove(index)}
            className="cursor-pointer"
            aria-label={`Remove flashcard ${index + 1}`}
            data-testid={`flashcard-remove-${index}`}
          >
            <Trash2 style={{ color: "red" }} className="w-5 h-5" />
          </button>
        )}
      </div>

      {sides.map(({ field, label, placeholder }) => (
        <div className="space-y-2" key={field}>
          <Label>
            {label} <span style={{ color: "red" }}>*</span>
          </Label>
          <Input
            value={card[field]}
            onChange={(e) => onChange(index, field, e.target.value)}
            placeholder={placeholder}
            className={`h-[60px] rounded-[12px] ${errors?.[field] ? "border-red-500" : ""}`}
            data-testid={`flashcard-${field}-input-${index}`}
          />
          {errors?.[field] && (
            <p style={{ color: "red" }} className="text-sm" data-testid={`flashcard-${field}-error-${index}`}>
              {errors[field]}
            </p>
          )}
        </div>
      ))}
    </Card>
  );
}
