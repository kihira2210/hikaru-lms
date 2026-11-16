import { useState, useRef } from "react";
import { Button } from "../ui/button";
import { ArrowLeft, ArrowRight, X, Edit, Shuffle, CheckCircle, RefreshCw } from "lucide-react";
import FlipCard from "../shared/Flipcard";
import FlashcardEditor from "../edit/EditFlashcard";
import NavigationHeader from "../shared/NavigationHeader";
import EditContentModal from "../shared/EditContentModal";
import { useFlashcardStudy } from "./flashcard/useFlashcardStudy";

interface FlashcardViewerProps {
  contentId: string;
  onBack: () => void;
  onNavigate: (page: string) => void;
  onSignOut: () => void;
  currentUser?: { name: string; email?: string; avatar?: string };
  isAdmin?: boolean;
}

const NAV_BUTTON_CLASS =
  "p-4 rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-200 disabled:opacity-20 disabled:cursor-not-allowed transition-all cursor-pointer";

/**
 * Full-screen flashcard study view backed by GET /content/flashcard/:id, with an inline edit modal.
 * @param props - Deck ID plus navigation, sign-out and current user info for the header.
 */
export default function FlashcardViewer({ contentId, onBack, onNavigate, onSignOut, currentUser, isAdmin = false }: FlashcardViewerProps) {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const unsavedCheckRef = useRef<(() => boolean) | null>(null);
  const study = useFlashcardStudy(contentId, onBack, !isEditModalOpen);
  const { deck, currentCard, currentIndex, total, isCurrentLearned } = study;

  /** Closes the edit modal, asking for confirmation when the editor has pending changes. */
  const handleCloseModal = () => {
    if (unsavedCheckRef.current?.() && !window.confirm("You have unsaved changes. Are you sure you want to close?")) return;
    setIsEditModalOpen(false);
  };

  /** Closes the modal and reloads the deck from the backend after a successful save. */
  const handleEditSuccess = () => {
    setIsEditModalOpen(false);
    void study.reload();
  };

  /** Leaves the viewer once the deck has been deleted from inside the modal. */
  const handleDeleted = () => {
    setIsEditModalOpen(false);
    onBack();
  };

  if (study.isLoading && !deck) {
    return (
      <div className="fixed inset-0 bg-white z-[9999] flex items-center justify-center text-[#2f327d] font-medium" data-testid="flashcard-view-loading">
        Loading flashcards...
      </div>
    );
  }

  if (!deck || !currentCard) {
    return (
      <div className="fixed inset-0 bg-white z-[9999] flex flex-col items-center justify-center gap-4">
        <p role="alert" style={{ color: "red" }} data-testid="flashcard-view-error">
          {study.loadError ?? "This flashcard set has no cards yet."}
        </p>
        <Button variant="outline" onClick={onBack} className="cursor-pointer" data-testid="flashcard-view-back-button">
          <X className="w-5 h-5 mr-2" /> Back to Course
        </Button>
      </div>
    );
  }

  return (
    <>
      <div className="fixed inset-0 z-[9999] bg-[#F6F7FB] flex flex-col h-screen w-screen overflow-hidden">
        <div className="flex-none">
          <NavigationHeader
            onNavigate={onNavigate}
            onSignOut={onSignOut}
            currentPage="view-flashcard"
            currentUser={currentUser ?? { name: "Anonymous" }}
            isAdmin={isAdmin}
          />
        </div>

        {/* Controls bar: back, progress and study actions */}
        <div className="flex-none h-[80px] w-full flex items-center justify-between px-6 bg-white border-b">
          <Button
            variant="outline"
            onClick={onBack}
            className="bg-white border-gray-300 text-gray-700 hover:bg-gray-50 hover:text-gray-900 shadow-sm rounded-lg h-12 px-4 flex items-center gap-2 text-base font-medium transition-all cursor-pointer"
            data-testid="flashcard-view-back-button"
          >
            <X className="w-5 h-5" />
            <span>Back to Course</span>
          </Button>

          <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg shadow-sm">
            <CheckCircle className="w-5 h-5 text-green-500" />
            <span className="text-sm font-medium text-gray-700" data-testid="flashcard-learned-count">
              {study.learnedCount} / {total} Learned
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={study.toggleReverse}
              className={`border-gray-300 shadow-sm rounded-lg h-12 px-4 flex items-center gap-2 cursor-pointer ${
                study.isReversed ? "bg-purple-500 text-white hover:bg-purple-600 border-purple-500" : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
              data-testid="flashcard-reverse-button"
            >
              <RefreshCw className="w-5 h-5" />
              <span>{study.isReversed ? "flip" : "flipped"}</span>
            </Button>
            <Button
              variant="outline"
              onClick={study.isShuffled ? study.resetOrder : study.shuffle}
              className="bg-white border-gray-300 text-gray-700 hover:bg-gray-50 shadow-sm rounded-lg h-12 px-4 flex items-center gap-2 cursor-pointer"
              data-testid="flashcard-shuffle-button"
            >
              <Shuffle className="w-5 h-5" />
              <span>{study.isShuffled ? "Reset Order" : "Shuffle"}</span>
            </Button>
            <Button
              onClick={() => setIsEditModalOpen(true)}
              className="bg-[#e63946] hover:bg-[#c72736] text-white rounded-lg h-12 px-4 flex items-center gap-2 cursor-pointer"
              data-testid="flashcard-edit-button"
            >
              <Edit className="w-5 h-5" />
              <span>Edit</span>
            </Button>
          </div>
        </div>

        {/* Card area */}
        <div className="flex-1 w-full flex items-center justify-center px-4 md:px-10">
          <div className="w-full max-w-6xl relative" style={{ height: "60vh", minHeight: "400px" }}>
            {isCurrentLearned && (
              <div className="absolute top-4 right-4 z-10 bg-green-500 text-white px-4 py-2 rounded-full flex items-center gap-2 shadow-lg">
                <CheckCircle className="w-5 h-5" />
                <span className="font-medium">Learned</span>
              </div>
            )}
            <FlipCard
              frontContent={study.isReversed ? currentCard.back : currentCard.front}
              backContent={study.isReversed ? currentCard.front : currentCard.back}
              isFlipped={study.isFlipped}
              onClick={study.toggleFlip}
            />
          </div>
        </div>

        {/* Footer: learned toggle and navigation */}
        <div className="flex-none h-[140px] flex flex-col items-center justify-start pt-4 gap-3">
          <Button
            onClick={study.toggleLearned}
            variant={isCurrentLearned ? "default" : "outline"}
            className={`h-10 px-6 rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
              isCurrentLearned ? "bg-green-500 hover:bg-green-600 text-white" : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
            }`}
            data-testid="flashcard-learned-button"
          >
            <CheckCircle className="w-5 h-5" />
            <span>{isCurrentLearned ? "Learned" : "Mark as Learned"}</span>
          </Button>

          <div className="flex items-center gap-16 md:gap-24 select-none">
            <button onClick={study.goPrev} disabled={currentIndex === 0} className={NAV_BUTTON_CLASS} title="Previous" data-testid="flashcard-prev-button">
              <ArrowLeft className="w-10 h-10 md:w-12 md:h-12" strokeWidth={2.5} />
            </button>
            <span className="text-xl md:text-2xl font-bold text-gray-700 min-w-[60px] text-center" data-testid="flashcard-position">
              {currentIndex + 1} / {total}
            </span>
            <button onClick={study.goNext} disabled={currentIndex === total - 1} className={NAV_BUTTON_CLASS} title="Next" data-testid="flashcard-next-button">
              <ArrowRight className="w-10 h-10 md:w-12 md:h-12" strokeWidth={2.5} />
            </button>
          </div>

          <p className="text-gray-400 text-xs font-bold uppercase tracking-widest">Space to flip • Arrows to navigate</p>
        </div>
      </div>

      {isEditModalOpen && (
        <EditContentModal
          title="Edit Flashcard Set"
          subtitle="Update your flashcards below. Changes will be saved to your library."
          onClose={handleCloseModal}
        >
          <FlashcardEditor
            contentId={contentId}
            onBack={handleCloseModal}
            onSuccess={handleEditSuccess}
            onDeleted={handleDeleted}
            onCheckUnsavedRef={unsavedCheckRef}
          />
        </EditContentModal>
      )}
    </>
  );
}
