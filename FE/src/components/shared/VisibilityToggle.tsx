import { useEffect, useState } from "react";

interface VisibilityToggleProps {
  checked: boolean;
  onChange: (isPublic: boolean) => void;
  /** Course the item is (or will be) attached to; only changes the helper text. */
  courseId?: string | null;
  disabled?: boolean;
  /** Test hook prefix, e.g. "quiz" -> "quiz-public-toggle". */
  testIdPrefix: string;
}

/**
 * "Make public in Library" switch bound to `isPublic`. Layout uses inline styles because
 * `index.css` is a static, pre-built Tailwind bundle.
 * @param props - Current value, change handler, course context and test hook prefix.
 */
export default function VisibilityToggle({ checked, onChange, courseId, disabled = false, testIdPrefix }: VisibilityToggleProps) {
  const hint = checked
    ? "Everyone can find this item in the Library."
    : courseId
      ? "Course Only: visible to members of the selected course."
      : "Private: only you can see this item.";

  return (
    <label
      style={{
        display: "flex", alignItems: "flex-start", gap: 12, padding: "14px 16px", borderRadius: 12,
        border: "1px solid #e5e7eb", backgroundColor: "#f9fafb", cursor: disabled ? "not-allowed" : "pointer",
      }}
      data-testid={`${testIdPrefix}-visibility`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        style={{ width: 20, height: 20, marginTop: 2, accentColor: "#14b8a6", cursor: "inherit" }}
        data-testid={`${testIdPrefix}-public-toggle`}
      />
      <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontWeight: 600, color: "#252641" }}>Make public in Library</span>
        <span style={{ fontSize: 13, color: "#696984" }}>{hint}</span>
      </span>
    </label>
  );
}

/**
 * Visibility state of a create form: private by default and automatically switched off
 * whenever a course is selected (the user may still tick it again).
 * @param courseId - Selected course ID (empty for personal content).
 * @returns `[isPublic, setIsPublic]`.
 */
export function useCreateVisibility(courseId?: string | null) {
  const [isPublic, setIsPublic] = useState(false);
  useEffect(() => {
    if (courseId) setIsPublic(false);
  }, [courseId]);
  return [isPublic, setIsPublic] as const;
}
