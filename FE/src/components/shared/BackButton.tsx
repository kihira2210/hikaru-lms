import type { CSSProperties } from "react";
import { Undo2 } from "lucide-react";

interface BackButtonProps {
  /** Navigates back (previous screen chosen by the app router). */
  onClick: () => void;
  /** Button label (defaults to "Back"). */
  label?: string;
  /** `data-testid` used by Playwright E2E tests. */
  testId?: string;
  /** Extra inline styles merged over the defaults. */
  style?: CSSProperties;
}

/** Inline layout so spacing never depends on the precompiled Tailwind sheet; hover lives in polish.css. */
const BASE_STYLE: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  height: 48,
  padding: "8px 20px",
  borderRadius: 12,
  border: "1px solid #9ca3af",
  background: "#ffffff",
  color: "#4b5563",
  fontSize: 15,
  fontWeight: 500,
  fontFamily: "Poppins, sans-serif",
  whiteSpace: "nowrap",
};

/**
 * Unified rounded "← Back" button shared by the viewer and editor screens.
 * @param props - Click handler, optional label, test id and style overrides.
 */
export default function BackButton({ onClick, label = "Back", testId, style }: BackButtonProps) {
  return (
    <button type="button" onClick={onClick} className="hk-btn-outline" style={{ ...BASE_STYLE, ...style }} data-testid={testId}>
      <Undo2 width={18} height={18} />
      <span>{label}</span>
    </button>
  );
}
