import { Pencil } from "lucide-react";
import { Button } from "../ui/button";

/** Primary accent of every Edit action (red is reserved for Delete). */
export const EDIT_ACCENT = "#14b8a6";

interface EditContentButtonProps {
  onClick: () => void;
  /** Button text, e.g. "Edit Quiz". */
  label?: string;
  /** Test hook, e.g. "quiz-edit-button". */
  testId: string;
  className?: string;
}

/**
 * Unified teal "Edit" button with a pencil icon used by all content viewers.
 * @param props - Click handler, label, test ID and optional extra classes.
 */
export default function EditContentButton({ onClick, label = "Edit", testId, className = "" }: EditContentButtonProps) {
  return (
    <Button
      type="button"
      onClick={onClick}
      className={`text-white rounded-[12px] cursor-pointer h-12 px-5 hover:opacity-90 ${className}`}
      style={{ backgroundColor: EDIT_ACCENT }}
      data-testid={testId}
    >
      <Pencil className="w-4 h-4 mr-2" /> {label}
    </Button>
  );
}
