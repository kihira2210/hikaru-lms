import { useRef } from "react";
import NavigationHeader from "../shared/NavigationHeader";
import type { ContentKind } from "../../types/content";
import EditQuiz from "./EditQuiz";
import EditDocument from "./EditDocument";
import EditFlashcard from "./EditFlashcard";
import EditVideo from "./EditVideo";

interface ContentEditorPageProps {
  kind: ContentKind;
  contentId: string;
  onNavigate: (page: string, data?: any) => void;
  onSignOut: () => void;
  currentUser: { name: string; email: string; avatar?: string };
  /** Leaves the editor (Back / after a successful save). */
  onDone: () => void;
  /** Leaves the editor after the content was deleted. */
  onDeleted: () => void;
}

/** App page IDs of the full-screen editors, per content kind. */
export const EDIT_ROUTES: Record<ContentKind, string> = {
  quiz: "edit-quiz",
  document: "edit-document",
  video: "edit-video",
  flashcard: "edit-flashcard",
};

/**
 * Resolves the content kind of an editor page ID.
 * @param page - App page ID (e.g. "edit-quiz").
 * @returns The kind, or null for non-editor pages.
 */
export function editKindOf(page: string): ContentKind | null {
  const entry = (Object.entries(EDIT_ROUTES) as [ContentKind, string][]).find(([, route]) => route === page);
  return entry ? entry[0] : null;
}

/**
 * Full-screen editor page shared by every entry point (viewers, CourseDetail, Library, History).
 * Leaving through the header asks for confirmation when the editor reports unsaved changes.
 * @param props - Content kind/ID, navigation callbacks and exit handlers.
 */
export default function ContentEditorPage({ kind, contentId, onNavigate, onSignOut, currentUser, onDone, onDeleted }: ContentEditorPageProps) {
  const unsavedCheckRef = useRef<(() => boolean) | null>(null);

  /** Runs an exit action, confirming first when there are unsaved edits. */
  const guarded = (action: () => void) => {
    if (unsavedCheckRef.current?.() && !window.confirm("You have unsaved changes. Are you sure you want to leave? Your changes will be lost.")) return;
    unsavedCheckRef.current = null;
    action();
  };

  const editorProps = { contentId, onBack: onDone, onSuccess: onDone, onDeleted, onCheckUnsavedRef: unsavedCheckRef };

  return (
    <div className="min-h-screen bg-white" data-testid={`content-editor-page-${kind}`}>
      <NavigationHeader
        onNavigate={(page) => guarded(() => onNavigate(page))}
        onSignOut={() => guarded(onSignOut)}
        currentPage={EDIT_ROUTES[kind]}
        currentUser={currentUser}
        isAdmin={false}
      />
      <div className="max-w-[1680px] mx-auto px-[120px] py-16" style={{ paddingTop: 28 }}>
        {kind === "quiz" && <EditQuiz {...editorProps} />}
        {kind === "document" && <EditDocument {...editorProps} />}
        {kind === "flashcard" && <EditFlashcard {...editorProps} />}
        {kind === "video" && <EditVideo {...editorProps} />}
      </div>
    </div>
  );
}
