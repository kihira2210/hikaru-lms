import type { FormEvent, ReactNode } from "react";
import { Button } from "../ui/button";

interface ModalShellProps {
  title: string;
  /** Prefix of the `data-testid` attributes (e.g. `create-org` → `create-org-modal`). */
  testId: string;
  submitLabel: string;
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
  children: ReactNode;
}

/** Shared input style for modal fields (the Tailwind stylesheet is pre-built, so inline styles are used). */
export const MODAL_FIELD_STYLE = {
  width: "100%",
  minHeight: 48,
  borderRadius: 12,
  border: "1px solid #e5e7eb",
  padding: "0 12px",
  background: "white",
};
/** Shared label class for modal fields. */
export const MODAL_LABEL_CLASS = "font-['Poppins',sans-serif] text-[14px] text-[#252641] mb-2 block";

/**
 * Lightweight centered modal form with title, error line and Cancel/Submit actions.
 * @param props - Title, labels, submit state, handlers and form fields.
 */
export default function ModalShell({ title, testId, submitLabel, isSubmitting, error, onSubmit, onClose, children }: ModalShellProps) {
  return (
    <div
      style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center" }}
      onClick={() => !isSubmitting && onClose()}
      data-testid={`${testId}-modal`}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{ background: "white", borderRadius: 20, padding: 32, width: 520, maxWidth: "90vw", display: "flex", flexDirection: "column", gap: 20 }}
      >
        <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#2f327d]">{title}</h2>
        {children}
        {error && (
          <p className="text-[14px]" style={{ color: "#e63946" }} data-testid={`${testId}-error`}>{error}</p>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 12 }}>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting} data-testid={`${testId}-cancel-btn`}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="bg-[#49bbbd] hover:bg-[#3a9a9c] text-white" data-testid={`${testId}-submit-btn`}>
            {isSubmitting ? "Saving..." : submitLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}

/**
 * Extracts a readable message from an unknown error.
 * @param err - Caught error.
 * @param fallback - Message used when the error carries none.
 */
export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}
