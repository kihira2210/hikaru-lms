import React, { useEffect } from "react";
import { createPortal } from "react-dom";

interface EditContentModalProps {
  /** Heading shown at the top of the modal. */
  title: string;
  /** Short helper text under the heading. */
  subtitle: string;
  /** Called when the backdrop or the close button is clicked. */
  onClose: () => void;
  /** Editor rendered inside the modal. */
  children: React.ReactNode;
}

/*
 * NOTE: `src/index.css` is a precompiled Tailwind build, so utilities that were not
 * generated at export time (e.g. `fixed`, `bg-black/50`, `max-w-5xl`) do not exist.
 * Layout-critical rules are therefore applied as inline styles.
 */
const OVERLAY_STYLE: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 100000,
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "center",
  padding: "5vh 16px",
  overflowY: "auto",
  backgroundColor: "rgba(0, 0, 0, 0.5)",
  backdropFilter: "blur(4px)",
  WebkitBackdropFilter: "blur(4px)",
};

const DIALOG_STYLE: React.CSSProperties = {
  position: "relative",
  width: "100%",
  maxWidth: "64rem",
  maxHeight: "90vh",
  overflowY: "auto",
  backgroundColor: "#ffffff",
  borderRadius: "16px",
  boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
};

/**
 * Full-screen portal modal that hosts a content editor on top of a viewer.
 * Locks page scrolling while open so only the dialog scrolls.
 * @param props - Heading, subtitle, close handler and the editor element.
 * @returns The modal rendered into `document.body`.
 */
export default function EditContentModal({ title, subtitle, onClose, children }: EditContentModalProps) {
  // 1. Lock background scrolling while the modal is mounted, restoring the previous value on close
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return createPortal(
    <div
      style={OVERLAY_STYLE}
      onClick={(e) => {
        // 2. Only a click on the backdrop itself closes the modal
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="edit-content-modal"
    >
      <div style={DIALOG_STYLE} onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-500 hover:text-gray-700 cursor-pointer"
          style={{ fontSize: "24px", lineHeight: 1, zIndex: 1 }}
          aria-label="Close"
          data-testid="edit-content-modal-close"
        >
          ×
        </button>

        <div style={{ padding: "32px 32px 0" }}>
          <h2 className="font-['Poppins',sans-serif] text-[24px] text-[#2f327d] font-bold">{title}</h2>
          <p className="font-['Poppins',sans-serif] text-[14px] text-[#696984] mt-2">{subtitle}</p>
        </div>

        {children}
      </div>
    </div>,
    document.body
  );
}
