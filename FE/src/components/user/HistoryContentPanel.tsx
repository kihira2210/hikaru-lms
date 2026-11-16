import React from "react";
import type { ContentKind } from "../../types/content";
import QuizEditor from "../edit/EditQuiz";
import QuizViewer from "../view/ViewQuiz";
import DocumentEditor from "../edit/EditDocument";
import DocumentViewer from "../view/ViewDocument";
import FlashcardEditor from "../edit/EditFlashcard";
import FlashcardViewer from "../view/ViewFlashcard";
import VideoEditor from "../edit/EditVideo";
import VideoViewer from "../view/ViewVideo";

interface HistoryContentPanelProps {
  mode: "edit" | "view";
  kind: ContentKind;
  contentId: string;
  /** Returns to the list (also used after a successful save/delete). */
  onBack: () => void;
  /** Switches a viewer to the editor of the given content. */
  onEdit: (id: string, kind: ContentKind) => void;
  /** Ref the editors fill with their unsaved-changes check. */
  unsavedCheckRef: React.MutableRefObject<(() => boolean) | null>;
  /** App-level navigation and sign-out, required by viewers with their own header. */
  onNavigate: (page: string) => void;
  onSignOut: () => void;
}

/** Decorative (disabled) AI button floating next to the quiz editor. */
const FloatingAIBadge = () => (
  <div style={{ position: "absolute", top: "50%", right: "-140px", transform: "translateY(-50%)", zIndex: 50 }}>
    <button
      disabled={true}
      className="relative flex items-center justify-center bg-[#252641] rounded-[30px] shadow-[0_8px_30px_rgb(0,0,0,0.2)] border-[4px] border-white/30 group transition-all duration-300 hover:scale-105 cursor-not-allowed"
      style={{ width: "100px", height: "100px" }}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent rounded-[26px] opacity-50"></div>
      <span
        className="font-['Poppins',sans-serif] text-white font-black tracking-wider drop-shadow-md"
        style={{ fontSize: "70px", lineHeight: 1 }}
      >
        AI
      </span>
    </button>
  </div>
);

/**
 * Renders the editor or viewer matching a content kind inside the history screen.
 * @param props - Mode, content kind/ID and navigation callbacks.
 */
export default function HistoryContentPanel({ mode, kind, contentId, onBack, onEdit, unsavedCheckRef, onNavigate, onSignOut }: HistoryContentPanelProps) {
  if (mode === "edit") {
    const editorProps = { contentId, onBack, onSuccess: onBack, onCheckUnsavedRef: unsavedCheckRef };
    return (
      <div className="w-full relative">
        {kind === "flashcard" && <FlashcardEditor {...editorProps} />}
        {kind === "document" && <DocumentEditor {...editorProps} />}
        {kind === "video" && <VideoEditor {...editorProps} />}
        {kind === "quiz" && (
          <>
            <QuizEditor {...editorProps} />
            <FloatingAIBadge />
          </>
        )}
      </div>
    );
  }

  const viewerProps = { contentId, onBack, onNavigate, onSignOut };
  return (
    <>
      {kind === "flashcard" && <FlashcardViewer {...viewerProps} />}
      {kind === "document" && <DocumentViewer contentId={contentId} onBack={onBack} onEdit={(id) => onEdit(id, "document")} />}
      {kind === "video" && <VideoViewer {...viewerProps} onEdit={(id) => onEdit(id, "video")} />}
      {kind === "quiz" && <QuizViewer {...viewerProps} onEdit={(id: string) => onEdit(id, "quiz")} />}
    </>
  );
}
